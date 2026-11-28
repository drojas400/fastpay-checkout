import reducer, { initialUiState, isLanguage, languageChanged } from './uiSlice';

describe('uiSlice', () => {
  it('starts in Spanish', () => {
    expect(reducer(undefined, { type: '@@init' })).toEqual(initialUiState);
  });

  it('changes the language', () => {
    expect(reducer(initialUiState, languageChanged('en')).language).toBe('en');
  });

  it('validates supported languages', () => {
    expect(isLanguage('es')).toBe(true);
    expect(isLanguage('en')).toBe(true);
    expect(isLanguage('fr')).toBe(false);
    expect(isLanguage(undefined)).toBe(false);
  });
});
