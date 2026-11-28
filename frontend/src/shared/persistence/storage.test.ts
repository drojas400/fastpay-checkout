import { clearState, loadState, saveState, STORAGE_KEY } from './storage';

describe('storage', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => jest.restoreAllMocks());

  it('saves and loads JSON state under the default key', () => {
    saveState({ step: 2 });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('{"step":2}');
    expect(loadState()).toEqual({ step: 2 });
  });

  it('returns undefined when nothing is stored', () => {
    expect(loadState('missing')).toBeUndefined();
  });

  it('returns undefined on corrupted data', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not json');
    expect(loadState()).toBeUndefined();
  });

  it('never throws when storage is unavailable', () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(() => saveState({ a: 1 })).not.toThrow();
    expect(() => clearState()).not.toThrow();
  });

  it('clears the stored state', () => {
    saveState({ a: 1 });
    clearState();
    expect(loadState()).toBeUndefined();
  });
});
