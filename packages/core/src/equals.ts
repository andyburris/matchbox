export type EqualityCheck<T> = (a: T, b: T) => boolean;

/** Same value as `===`, except NaN equals NaN and 0 doesn't equal -0 */
export const strictEquals: EqualityCheck<unknown> = Object.is;

/** Compares what valueOf() returns, so two Dates with the same time are equal. Other objects compare by identity. */
export const valueOfEquals: EqualityCheck<unknown> = (a, b) => Object.is(a, b) || Object.is(primitiveOf(a), primitiveOf(b));

function primitiveOf(value: unknown): unknown {
  // Skips null, undefined and Object.create(null), which have no valueOf
  const valueOf = (value as { valueOf?: unknown } | null | undefined)?.valueOf;
  return typeof valueOf === "function" ? valueOf.call(value) : value;
}
