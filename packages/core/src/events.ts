import { noChange } from 'lit-html';
import { Directive, directive, PartType, type DirectiveResult, type ElementPart, type PartInfo } from 'lit-html/directive.js';
import type { EventDefinition, EventHandler } from '@matchbox-wc/protocols';

type AnyHandler = (detail: never, event: CustomEvent<never>) => void;

class ListenDirective extends Directive {
  private handler: AnyHandler = () => {};
  private type: string | undefined;
  private readonly listener = (e: Event) => {
    const custom = e as CustomEvent<never>;
    this.handler(custom.detail, custom);
  };

  constructor(partInfo: PartInfo) {
    super(partInfo);
    if (partInfo.type !== PartType.ELEMENT) {
      throw new Error('[matchbox] listen() belongs in an element position, e.g. <div ${listen(MyEvent, fn)}>');
    }
  }

  render(_event: { readonly type: string }, _handler: AnyHandler): typeof noChange {
    return noChange;
  }

  update(part: ElementPart, [event, handler]: [{ readonly type: string }, AnyHandler]): typeof noChange {
    // Keep one listener on the element and swap the handler every render; only re-attach if the event changes
    this.handler = handler;
    if (event.type !== this.type) {
      if (this.type !== undefined) part.element.removeEventListener(this.type, this.listener);
      part.element.addEventListener(event.type, this.listener);
      this.type = event.type;
    }
    return noChange;
  }
}

const listenDirective = directive(ListenDirective);

/** Calls `handler` whenever `event` reaches this element. Use one per event: `<div ${listen(EventA, () => ...)} ${listen(EventB, () => ...)}>` */
export function listen<T>(event: EventDefinition<T>, handler: EventHandler<T>): DirectiveResult {
  return listenDirective(event, handler);
}
