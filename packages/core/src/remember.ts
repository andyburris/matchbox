
import { activeMatchboxOptions } from "./config";
import type { EqualityCheck } from "./equals";
import { runtime } from "./reactivity";

export const Disposable = Symbol('Disposable');

export type RememberOptions<K> = {
  /** Defaults to the configureMatchbox() defaultEqualityCheck */
  equalityCheck?: EqualityCheck<K>;
};

export function remember<T, K = unknown>(
  calculation: () => T, 
  keys: K[] = [],
  options: RememberOptions<K> = {},
): T {

  const controller = runtime.currentController;
  if (!controller) {
    throw new Error("remember() must be called inside a component execution context.");
  }

  const cache = controller.hooksCache;
  const index = runtime.currentHookIndex++;

  // First mount
  if (index >= cache.length) {
    const value = calculation();
    cache.push({ value, keys });
    return value;
  }

  // Subsequent passes
  const record = cache[index];
  const equalityCheck = options.equalityCheck ?? activeMatchboxOptions.defaultEqualityCheck;
  const keysChanged = keys.length !== record.keys.length || 
    keys.some((k, i) => !equalityCheck(k, record.keys[i]));

  if (keysChanged) {
    if (record.value && typeof record.value[Disposable] === 'function') {
      record.value[Disposable]();
    }
    
    record.value = calculation();
    record.keys = keys;
  }

  return record.value;
}

/** Get a handle to the custom element the component is rendering into. */
export function rememberHost(): HTMLElement {
  const controller = runtime.currentController;
  if (!controller) {
    throw new Error("rememberHost() must be called inside a component execution context.");
  }

  return remember(() => controller.host);
}
