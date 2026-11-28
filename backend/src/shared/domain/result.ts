/**
 * Railway Oriented Programming primitives.
 *
 * A use case is a pipeline of steps. Each step returns a Result: the "success
 * track" (Ok) carries a value forward, the "failure track" (Err) short-circuits
 * the rest of the pipeline and carries a typed domain error to the caller.
 */
export type Ok<T> = { readonly ok: true; readonly value: T };
export type Err<E> = { readonly ok: false; readonly error: E };
export type Result<T, E> = Ok<T> | Err<E>;

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value });
export const err = <E>(error: E): Err<E> => ({ ok: false, error });

export const isOk = <T, E>(result: Result<T, E>): result is Ok<T> => result.ok;
export const isErr = <T, E>(result: Result<T, E>): result is Err<E> =>
  !result.ok;

/** Transforms the success value; failures pass through untouched. */
export const map = <T, U, E>(
  result: Result<T, E>,
  fn: (value: T) => U,
): Result<U, E> => (result.ok ? ok(fn(result.value)) : result);

/** Transforms the error; successes pass through untouched. */
export const mapErr = <T, E, F>(
  result: Result<T, E>,
  fn: (error: E) => F,
): Result<T, F> => (result.ok ? result : err(fn(result.error)));

/**
 * Chains a step that can itself fail (a.k.a. bind / flatMap). The error
 * type widens as steps are added: Result<U, E | F>.
 */
export const bind = <T, U, E, F>(
  result: Result<T, E>,
  fn: (value: T) => Result<U, F>,
): Result<U, E | F> => (result.ok ? fn(result.value) : result);

/** Async version of bind, for steps that hit I/O (DB, payment gateway). */
export const bindAsync = async <T, U, E, F>(
  result: Result<T, E> | Promise<Result<T, E>>,
  fn: (value: T) => Promise<Result<U, F>>,
): Promise<Result<U, E | F>> => {
  const resolved = await result;
  return resolved.ok ? fn(resolved.value) : resolved;
};

/** Runs a side effect on the success track without changing the value. */
export const tap = <T, E>(
  result: Result<T, E>,
  fn: (value: T) => void,
): Result<T, E> => {
  if (result.ok) fn(result.value);
  return result;
};

/** Collapses both tracks into a single value. */
export const match = <T, E, R>(
  result: Result<T, E>,
  handlers: { ok: (value: T) => R; err: (error: E) => R },
): R => (result.ok ? handlers.ok(result.value) : handlers.err(result.error));

/** Wraps a promise that may reject into a Result, mapping the thrown value. */
export const fromPromise = async <T, E>(
  promise: Promise<T>,
  onError: (cause: unknown) => E,
): Promise<Result<T, E>> => {
  try {
    return ok(await promise);
  } catch (cause) {
    return err(onError(cause));
  }
};
