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
    provider: (value) => createContextProvider(context, value),
    request: (target) => requestContext(context, target),
    subscribe: (target, callback) => subscribeToContext(context, target, callback),
  };
  return context;
}

/*
 * The standalone versions of a context's methods. These only use `context` as a key compared with ===,
 * so they work with a context made by any copy or version of this package. Libraries should call these
 * rather than the methods, which run whichever copy created the context.
 */

/** Same as `context.request(target)` */
export function requestContext<T>(context: Context<T>, target: EventTarget): T | undefined {
  let value: T | undefined;
  dispatchRequest(target, context, false, (provided) => { value = provided; });
  return value;
}

/** Same as `context.subscribe(target, callback)` */
export function subscribeToContext<T>(context: Context<T>, target: EventTarget, callback: (value: T) => void): () => void {
  let unsubscribe: (() => void) | undefined;
  dispatchRequest(target, context, true, (value, unsub) => {
    unsubscribe = unsub;
    callback(value);
  });
  return () => unsubscribe?.();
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

/** Same as `context.provider(initial)` */
export function createContextProvider<T>(context: Context<T>, initial: T): ContextProvider<T> {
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

/** A `context-request` listener that answers for each of `providers` */
export function provideContext(...providers: Pick<ContextProvider<unknown>, "handle">[]): (event: Event) => void {
  return (event) => { for (const provider of providers) provider.handle(event); };
}

