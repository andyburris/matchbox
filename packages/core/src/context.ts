import { createContextProvider, subscribeToContext, type Context, type ContextProvider } from "@matchbox-wc/protocols";
import { rememberLaunchedEffect } from "./effect";
import { runtime } from "./reactivity";
import { Disposable, remember, type RememberOptions } from "./remember";
import { mutableStateOf, type State } from "./state";

/**
 * Provides `value` to every descendant consuming `context`, as a provider to pass to `provideContext()`.
 * Note that `keys` defaults to [value] rather than the usual []
 */
export function rememberContextProvider<T, K = T>(
  context: Context<T>,
  value: T,
  keys: K[] = [value as unknown as K],
  options: RememberOptions<K> = {},
): Pick<ContextProvider<T>, "handle"> {
  const provider = remember(() => createContextProvider(context, value));
  rememberLaunchedEffect(() => provider.setValue(value), keys, options);
  // Strips setValue, so the provided value only ever comes from `value` rather than imperative calls
  return { handle: provider.handle };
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
  const unsubscribe = subscribeToContext(context, controller.host, (value) => state.setValue(value));
  return Object.assign(state, { [Disposable]: unsubscribe });
}