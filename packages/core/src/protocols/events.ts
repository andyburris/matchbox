import { noChange } from 'lit-html';
import {
    Directive,
    directive,
    PartType,
    type DirectiveResult,
    type ElementPart,
    type PartInfo,
} from 'lit-html/directive.js';

type AnyHandler = (detail: never, event: CustomEvent<never>) => void;
type AnyBinding = readonly [event: { readonly type: string }, handler: AnyHandler];
export type EventHandler<T> = (detail: T, event: CustomEvent<T>) => void;
export type Binding<T> = readonly [event: EventDefinition<T>, handler: EventHandler<T>];

class ListenDirective extends Directive {
  private bindings: readonly AnyBinding[] = [];
  private attached = false;

  constructor(partInfo: PartInfo) {
    super(partInfo);
    if (partInfo.type !== PartType.ELEMENT) {
      throw new Error('[matchbox] listen() belongs in an element position, e.g. <div ${Event.listen(fn)}>');
    }
  }

  render(_bindings: readonly AnyBinding[]): typeof noChange {
    return noChange;
  }

  update(part: ElementPart, [bindings]: [readonly AnyBinding[]]): typeof noChange {
    // Attach the DOM listeners once but swap the handlers every render
    this.bindings = bindings;

    if (!this.attached) {
      this.attached = true;
      bindings.forEach(([event], index) => {
        part.element.addEventListener(event.type, (e) => {
          const custom = e as CustomEvent<never>;
          this.bindings[index]?.[1](custom.detail, custom);
        });
      });
    }

    return noChange;
  }
}

const listenDirective = directive(ListenDirective);

/** Wires several events onto one element — one element part can only hold one directive. */
export function listenBindings<T extends readonly unknown[]>(
  bindings: { [K in keyof T]: Binding<T[K]> },
): DirectiveResult {
  return listenDirective(bindings);
}

const DEFAULT_INIT: EventInit = { bubbles: true, composed: true };

export type EventDefinition<T, K extends string = string> = {
  create(detail: T): CustomEvent<T>;
  readonly type: K;
  listen(handler: EventHandler<T>): DirectiveResult;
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
    listen: (handler) => listenDirective([[{ type }, handler]]),
    handler: (handler) => (event) => {
      const custom = event as CustomEvent<T>;
      handler(custom.detail, custom);
    },
  };
}

