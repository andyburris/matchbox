import type { EqualityCheck } from "./equals";

/** Turns an attribute's string into the param's value, and back when a parent sets it. */
export type Converter<T> = {
  parse(raw: string): T;
  /** Defaults to String(value) */
  stringify?(value: T): string;
};

export type ParamOptions<T> = {
  /** The attribute name, if it shouldn't be the kebab-case of the param's key */
  name?: string;
  equalityCheck?: EqualityCheck<T>;
};

type ParamBase<T> = {
  readonly defaultValue: T;
  readonly name?: string;
  equalityCheck?(a: T, b: T): boolean; // Method syntax, so a Param<string> still counts as a Param<unknown>
};

export type Param<T> =
  | ParamBase<T> & { readonly kind: "property" }
  | ParamBase<T> & { readonly kind: "attribute" | "boolean"; readonly converter: Converter<T> };

/** The attribute an attribute param reads from */
export function attributeNameOf(key: string, param: Param<unknown>): string {
  return param.name ?? key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
}

function custom<T>(converter: Converter<T>, defaultValue: T, options: ParamOptions<T> = {}): Param<T> {
  return { kind: "attribute", converter, defaultValue, ...options };
}

function optionalCustom<T>(converter: Converter<T>, options: ParamOptions<T | undefined> = {}): Param<T | undefined> {
  return custom<T | undefined>(converter, undefined, options);
}

const text: Converter<string> = { parse: (raw) => raw };
const numeric: Converter<number> = { parse: Number };
const presence: Converter<boolean> = { parse: () => true }; // Present means true, whatever the value, as with native boolean attributes

export const attr = {
  string: (defaultValue: string, options?: ParamOptions<string>) => custom(text, defaultValue, options),
  number: (defaultValue: number, options?: ParamOptions<number>) => custom(numeric, defaultValue, options),
  /** Present means true. There's no default or optional version: an absent attribute is always false. */
  boolean: (options: ParamOptions<boolean> = {}): Param<boolean> => ({ kind: "boolean", converter: presence, defaultValue: false, ...options }),

  custom,
  optional: {
    string: (options?: ParamOptions<string | undefined>) => optionalCustom(text, options),
    number: (options?: ParamOptions<number | undefined>) => optionalCustom(numeric, options),
    custom: optionalCustom,
  },
};

export function prop<T>(defaultValue: T, options?: ParamOptions<T>): Param<T>;
/** Only when T includes undefined, which is then the default */
export function prop<T>(...none: undefined extends T ? [] : [defaultValue: T]): Param<T>;
export function prop<T>(defaultValue?: T, options: ParamOptions<T> = {}): Param<T | undefined> {
  return { kind: "property", defaultValue, ...options };
}


/* MAPPINGS */

export type Params = Record<string, Param<unknown>>;

/** Where a render argument comes from: a param's key, or an object gathering several. */
type Slot = string | { readonly [key: string]: Slot };

/** Slot, as a type: `true` for one param, or an object of the keys props() mapped */
type Shape = true | { readonly [key: string]: Shape };

// String keys rather than unique symbols, so two copies of these declarations still match
export type Mapping<A extends unknown[], S extends Shape[] = Shape[]> = {
  readonly params: Params;
  readonly slots: readonly Slot[];
  /** Only for type checking against the render function */
  readonly "~args"?: A;
  readonly "~shape"?: S;
};

type Entry = Param<unknown> | Mapping<[unknown]>;
type ValueOf<E> = E extends Mapping<[infer T]> ? T : E extends Param<infer T> ? T : never;
type ShapeOf<E> = E extends Mapping<[unknown], [infer S extends Shape]> ? S : true;

/** The render parameters and props() keys that a mapping leaves out, optional ones included */
export type Unmapped<V, S> = S extends true ? never
  : Exclude<KeysOf<V>, keyof S> | { [K in KeysOf<S> & keyof V]: Unmapped<NonNullable<V[K]>, S[K]> }[KeysOf<S> & keyof V];
type KeysOf<T> = T extends readonly unknown[] ? Extract<keyof T, `${number}`> : keyof T;

/** Element attributes and properties share one namespace, however deeply they're nested in the render arguments */
function collect(params: Params, key: string, entry: Entry): Slot {
  if ("slots" in entry) {
    for (const [nestedKey, param] of Object.entries(entry.params)) collect(params, nestedKey, param);
    return entry.slots[0];
  }
  if (key in params) throw new Error(`[matchbox] "${key}" is mapped to more than one argument`);
  params[key] = entry;
  return key;
}

/** Maps params (or nested props()) to one object argument. */
export function props<S extends Record<string, Entry>>(entries: S): Mapping<[{ [K in keyof S]: ValueOf<S[K]> }], [{ [K in keyof S]: ShapeOf<S[K]> }]> {
  const params: Params = {};
  const slot = Object.fromEntries(Object.entries(entries).map(([key, entry]) => [key, collect(params, key, entry)]));
  return { params, slots: [slot] };
}

/** Maps params to positional arguments: `{ key: param }` passes one value, `props({...})` passes an object. */
export function args<E extends (Record<string, Param<unknown>> | Mapping<[unknown]>)[]>(
  ...entries: E
): Mapping<
  { [I in keyof E]: E[I] extends Mapping<[infer T]> ? T : ValueOf<E[I][keyof E[I]]> },
  { [I in keyof E]: ShapeOf<E[I]> }
> {
  const params: Params = {};
  const slots = entries.map((entry, index) => {
    if ("slots" in entry) return collect(params, "", entry as Mapping<[unknown]>);

    const keys = Object.keys(entry);
    if (keys.length !== 1) {
      throw new Error(`[matchbox] args() entry ${index} must have exactly one key (wrap several in props()), but has ${keys.length}`);
    }
    return collect(params, keys[0], entry[keys[0]]);
  });
  return { params, slots };
}

function read(slot: Slot, values: Record<string, unknown>): unknown {
  if (typeof slot === "string") return values[slot];
  return Object.fromEntries(Object.entries(slot).map(([key, nested]) => [key, read(nested, values)]));
}

function write(slot: Slot, arg: unknown, values: Record<string, unknown>): void {
  if (typeof slot === "string") values[slot] = arg;
  else for (const [key, nested] of Object.entries(slot)) write(nested, (arg as Record<string, unknown> | undefined)?.[key], values);
}

/** The element's current param values, as render arguments. */
export function toArgs(mapping: Mapping<unknown[]>, values: Record<string, unknown>): unknown[] {
  return mapping.slots.map((slot) => read(slot, values));
}

/** Render arguments from a `${Component(...)}` call, as the param values to set on the element. */
export function fromArgs(mapping: Mapping<unknown[]>, args: readonly unknown[]): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  mapping.slots.forEach((slot, index) => write(slot, args[index], values));
  return values;
}
