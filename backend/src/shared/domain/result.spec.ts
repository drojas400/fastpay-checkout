import {
  bind,
  bindAsync,
  err,
  fromPromise,
  isErr,
  isOk,
  map,
  mapErr,
  match,
  ok,
  Result,
  tap,
} from './result';

type TestError = 'NEGATIVE' | 'TOO_BIG' | 'BOOM';

const positive = (n: number): Result<number, TestError> =>
  n >= 0 ? ok(n) : err('NEGATIVE');
const small = (n: number): Result<number, TestError> =>
  n <= 10 ? ok(n) : err('TOO_BIG');

describe('Result (Railway Oriented Programming)', () => {
  it('builds ok and err values and narrows them', () => {
    expect(isOk(ok(1))).toBe(true);
    expect(isErr(ok(1))).toBe(false);
    expect(isErr(err('BOOM'))).toBe(true);
    expect(isOk(err('BOOM'))).toBe(false);
  });

  it('map transforms only the success track', () => {
    expect(map(ok(2), (n) => n * 2)).toEqual(ok(4));
    expect(map(err<TestError>('BOOM'), (n: number) => n * 2)).toEqual(
      err('BOOM'),
    );
  });

  it('mapErr transforms only the failure track', () => {
    expect(mapErr(err('BOOM'), (e) => `${e}!`)).toEqual(err('BOOM!'));
    expect(mapErr(ok(1), (e: string) => `${e}!`)).toEqual(ok(1));
  });

  it('bind chains steps and short-circuits on the first failure', () => {
    expect(bind(positive(5), small)).toEqual(ok(5));
    expect(bind(positive(50), small)).toEqual(err('TOO_BIG'));
    const second = jest.fn(small);
    expect(bind(positive(-1), second)).toEqual(err('NEGATIVE'));
    expect(second).not.toHaveBeenCalled();
  });

  it('bindAsync chains async steps and accepts promised results', async () => {
    const asyncSmall = (n: number) => Promise.resolve(small(n));
    await expect(bindAsync(positive(3), asyncSmall)).resolves.toEqual(ok(3));
    await expect(
      bindAsync(Promise.resolve(positive(-3)), asyncSmall),
    ).resolves.toEqual(err('NEGATIVE'));
  });

  it('tap runs side effects only on success', () => {
    const spy = jest.fn();
    expect(tap(ok(7), spy)).toEqual(ok(7));
    expect(spy).toHaveBeenCalledWith(7);
    spy.mockClear();
    tap(err('BOOM'), spy);
    expect(spy).not.toHaveBeenCalled();
  });

  it('match collapses both tracks', () => {
    const handlers = { ok: (n: number) => `ok:${n}`, err: (e: string) => e };
    expect(match(ok(1), handlers)).toBe('ok:1');
    expect(match(err('BOOM'), handlers)).toBe('BOOM');
  });

  it('fromPromise captures resolved and rejected promises', async () => {
    await expect(
      fromPromise(Promise.resolve(1), () => 'BOOM'),
    ).resolves.toEqual(ok(1));
    await expect(
      fromPromise(Promise.reject(new Error('x')), () => 'BOOM'),
    ).resolves.toEqual(err('BOOM'));
  });
});
