import { languageChanged } from '../features/ui/uiSlice';
import { loadState, STORAGE_KEY } from '../shared/persistence/storage';
import { createPersistedStore, hydrate, selectPersistedState, setupStore } from './store';

describe('store', () => {
  beforeEach(() => window.localStorage.clear());

  it('hydrates a valid persisted language', () => {
    expect(hydrate({ ui: { language: 'en' } }).ui?.language).toBe('en');
  });

  it('falls back to defaults on malformed persisted data', () => {
    expect(hydrate({ ui: { language: 'xx' } }).ui?.language).toBe('es');
    expect(hydrate(undefined).ui?.language).toBe('es');
  });

  it('selects only the persisted slices', () => {
    const store = setupStore();
    expect(selectPersistedState(store.getState())).toEqual({ ui: { language: 'es' } });
  });

  it('persists changes and restores them in a new store (page refresh)', () => {
    const first = createPersistedStore();
    first.dispatch(languageChanged('en'));
    expect(loadState(STORAGE_KEY)).toEqual({ ui: { language: 'en' } });

    const afterRefresh = createPersistedStore();
    expect(afterRefresh.getState().ui.language).toBe('en');
  });
});
