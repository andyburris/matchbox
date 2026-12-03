import { valueOfEquals, type EqualityCheck } from "./equals";
import { type HydrateDOM } from "./hydrate";
import { runtime } from "./reactivity";


export type MatchboxOptions = {
  defaultAdoptedStylesheets: CSSStyleSheet[],
  hydrate: HydrateDOM | null,
  unregisteredComponentTag: `${string}-${string}`,
  defaultEqualityCheck: EqualityCheck<unknown>,
}

export let activeMatchboxOptions: MatchboxOptions = {
  defaultAdoptedStylesheets: [],
  hydrate: null,
  unregisteredComponentTag: "mb-component",
  defaultEqualityCheck: valueOfEquals,
}

export function configureMatchbox(options: Partial<MatchboxOptions>) {
  activeMatchboxOptions = { ...activeMatchboxOptions, ...options };

  // flag for prerender build step to pick up
  if (activeMatchboxOptions.hydrate) (globalThis as any).__matchboxHydrationRuntime = runtime;
}