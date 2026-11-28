import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export const LANGUAGES = ['es', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

export interface UiState {
  language: Language;
}

export const initialUiState: UiState = { language: 'es' };

export const isLanguage = (value: unknown): value is Language =>
  typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);

const uiSlice = createSlice({
  name: 'ui',
  initialState: initialUiState,
  reducers: {
    languageChanged(state, action: PayloadAction<Language>) {
      state.language = action.payload;
    },
  },
});

export const { languageChanged } = uiSlice.actions;
export default uiSlice.reducer;
