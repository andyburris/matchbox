# `@matchbox-wc/protocols`
Tiny helpers to make it easier to work with custom events and the [Web Components Context Protocol](https://github.com/webcomponents-cg/community-protocols/blob/main/proposals/context.md).

## Quick start
Add the library to your project:
```bash
npm i @matchbox-wc/protocols
```

## Events
1. Define an event with:
    ```ts
    const MyEvent = defineEvent<Item>("my-event")
    ```
2. From an element, dispatch an instance of that event with:
    ```ts
    element.dispatchEvent(MyEvent.create(item))
    ```
3. On any parent element, listen for the event with:
    ```ts
    element.addEventListener(MyEvent.type, MyEvent.handler((item, event) => ...))
    ```

As an alternative to specifying the generic type for each event, you can instead augment `GlobalEventHandlersEventMap`:
```ts
declare global {
  interface GlobalEventHandlersEventMap {
    "my-event": CustomEvent<Item>;
  }
}

const MyEvent = defineEvent("my-event")
```

This ensures your event doesn't overlap with any native events (e.g. "click"), and allows you to use `addEventListener` fully typed:
```ts
element.addEventListener("my-event", (event) => ...) // `event.detail` has its type automatically inferred
```

> By default, events use `{ bubbles: true, composed: true }` to allow them to pass through the shadow roots of different components. You can customize that, and anything else about the event, with `defineEvent`'s optional second parameter.

## Context
The [Web Components Context Protocol](https://github.com/webcomponents-cg/community-protocols/blob/main/proposals/context.md) makes it easy for parent elements to pass data to their descendants without prop drilling. Descendants dispatch the `context-request` event, and parents can listen for it and respond with the relevant data. Descendants have to specify *which* context they're consuming, and parents will only respond if they can provide that context.

1. Define a context with:
    ```ts
    const MyContext = defineContext<Item>("description")
    ```
2. Provide that context in a parent element by listening for the `context-request` event:
    ```ts
    const provider = MyContext.provider(initialValue)
    element.addEventListener("context-request", provideContext(provider, /* can provide multiple */))
        
    // elsewhere in the parent
    provider.setValue(nextValue)
    ```
3. Consume that context in a descendant element:
    ```ts
    // either make a one-off request
    const item: Item | undefined = MyContext.request(element)
    
    // or subscribe to any changes from the parent
    const unsubscribe = MyContext.subscribe(element, (item: Item) => ...)
    ```

### Notes
- Any `Context` created by `defineContext()` will work with any protocol-compliant library (e.g. Matchbox, or `@lit/context`). 
- For libraries that might be handling `Context`s produced by a different version of `@matchbox-wc/protocols`, the library provides `requestContext`, `subscribeToContext`, and `createContextProvider`, so you're not relying on the internal structure of `Context`.