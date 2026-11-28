import { combineReducers, configureStore } from '@reduxjs/toolkit';
import uiReducer, { initialUiState, isLanguage } from '../features/ui/uiSlice';
import { loadState, saveState } from '../shared/persistence/storage';

const rootReducer = combineReducers({ ui: uiReducer });

export type RootState = ReturnType<typeof rootReducer>;

/** Only the slices listed here survive a page refresh. */
export function selectPersistedState(state: RootState): Partial<RootState> {
  return { ui: state.ui };
}

/** Rebuilds a safe preloaded state, ignoring anything malformed. */
export function hydrate(persisted: unknown): Partial<RootState> {
  const candidate = (persisted ?? {}) as Partial<RootState>;
  const language = candidate.ui?.language;
  return {
    ui: { ...initialUiState, language: isLanguage(language) ? language : initialUiState.language },
  };
}

export function setupStore(preloadedState?: Partial<RootState>) {
  return configureStore({ reducer: rootReducer, preloadedState });
}

export function createPersistedStore() {
  const store = setupStore(hydrate(loadState()));
  store.subscribe(() => saveState(selectPersistedState(store.getState())));
  return store;
}

export type AppStore = ReturnType<typeof setupStore>;
export type AppDispatch = AppStore['dispatch'];
