export type Context<T> = {
  readonly description: string | undefined;
  /** Answers requests for this context; attach `handle` as a `context-request` listener. */
  provider(value: T): ContextProvider<T>;
  /** The nearest provided value, or undefined if nothing above `target` answered. */
  request(target: EventTarget): T | undefined;
  /** Calls `callback` with the nearest provided value, then again whenever it changes. `target` must be connected. */
  subscribe(target: EventTarget, callback: (value: T) => void): () => void;
};

export type ContextProvider<T> = {
  readonly handle: (event: Event) => void;
  setValue(value: T): void;
};

type ContextCallback<T> = (value: T, unsubscribe?: () => void) => void;

type ContextRequest<T> = Event & {
  readonly context: Context<T>;
  readonly callback: ContextCallback<T>;
  readonly subscribe?: boolean;
};

export function defineContext<T>(description?: string): Context<T> {
  const context: Context<T> = {
    description,
    provider: (value) => createProvider(context, value),
    request: (target) => {
      let value: T | undefined;
      dispatchRequest(target, context, false, (provided) => { value = provided; });
      return value;
    },
    subscribe: (target, callback) => {
      let unsubscribe: (() => void) | undefined;
      dispatchRequest(target, context, true, (value, unsub) => {
        unsubscribe = unsub;
        callback(value);
      });
      return () => unsubscribe?.();
    },
  };
  return context;
}

function dispatchRequest<T>(target: EventTarget, context: Context<T>, subscribe: boolean, callback: ContextCallback<T>): void {
  // Standard WC protocol payload: own properties on the event, not a CustomEvent detail
  const event = Object.assign(new Event("context-request", {
    bubbles: true,
    composed: true, // Breaks through Shadow DOM boundaries
  }), { context, subscribe, callback });

  // Fires synchronously up the DOM tree
  target.dispatchEvent(event);
}

function createProvider<T>(context: Context<T>, initial: T): ContextProvider<T> {
  let current = initial;
  const subscribers = new Set<ContextCallback<T>>();

  return {
    handle: (event) => {
      const request = event as ContextRequest<T>;
      if (request.context !== context) return;

      // Halt event bubbling immediately so nested context scopes do not overwrite each other
      request.stopImmediatePropagation();

      // Non-subscribing requests must not be retained or handed an unsubscribe
      if (!request.subscribe) return request.callback(current);
      subscribers.add(request.callback);
      request.callback(current, () => subscribers.delete(request.callback));
    },
    setValue: (value) => {
      current = value;
      for (const callback of [...subscribers]) callback(value, () => subscribers.delete(callback));
    },
  };
}

/** Helper to listen to several context providers in a single "context-request" event handler. */
export function combineProviders(...handlers: ((event: Event) => void)[]): (event: Event) => void {
  return (event) => {
    for (const handle of handlers) handle(event);
  };
}
