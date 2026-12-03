
export type EventHandler<T> = (detail: T, event: CustomEvent<T>) => void;

const DEFAULT_INIT: EventInit = { bubbles: true, composed: true };

export type EventDefinition<T, K extends string = string> = {
  create(detail: T): CustomEvent<T>;
  readonly type: K;
  /** Wraps `handler` as a plain listener, for addEventListener or an `@event` key in .with(). */
  handler(handler: EventHandler<T>): (event: Event) => void;
};

type EventMap = GlobalEventHandlersEventMap;
type DetailOf<K extends keyof EventMap> = EventMap[K] extends CustomEvent<infer T> ? T : `${K} is a native DOM event. Pick a different name for your custom event.`;

/** Takes its detail type from GlobalEventHandlersEventMap, where `type` has been declared. */
export function defineEvent<K extends keyof EventMap>(type: K, init?: EventInit): EventDefinition<DetailOf<K>, K>;
export function defineEvent<T = void>(type: string, init?: EventInit): EventDefinition<T>;
export function defineEvent<T>(type: string, init?: EventInit): EventDefinition<T> {
  return {
    type,
    create: (detail) => new CustomEvent(type, { ...DEFAULT_INIT, ...init, detail }),
    handler: (handler) => (event) => {
      const custom = event as CustomEvent<T>;
      handler(custom.detail, custom);
    },
  };
}

