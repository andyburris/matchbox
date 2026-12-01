import { rememberLaunchedEffect } from "./effect";
import { type Context } from "./protocols/context";
import { runtime } from "./reactivity";
import { Disposable, remember } from "./remember";
import { mutableStateOf, type State } from "./state";

/**
 * Provides `value` to every descendant consuming `context`, as a handler to attach to `@context-request`. 
 * Note that `keys` defaults to [value] rather than the usual []
 */
export function rememberContextProvider<T>(
  context: Context<T>,
  value: T,
  keys: any[] = [value]
): (e: Event) => void {
  const provider = remember(() => context.provider(value));
  rememberLaunchedEffect(() => provider.setValue(value), keys);
  return provider.handle;
}

/** 
 * The nearest value provided for `context`.
 * For ergonomic purposes, this is typed as a plain T,
 * but it will be undefined if there's no provider above the component. */
export function rememberContextConsumer<T>(context: Context<T>): T {
  return remember(() => consumeContext(context)).value!;
}

function consumeContext<T>(context: Context<T>): State<T> {
  const controller = runtime.currentController;
  if (!controller) throw new Error("consumeContext() must be called inside a component execution context.");

  const state = mutableStateOf(undefined as T);
  const unsubscribe = context.subscribe(controller.host, (value) => state.setValue(value));
  return Object.assign(state, { [Disposable]: unsubscribe });
}