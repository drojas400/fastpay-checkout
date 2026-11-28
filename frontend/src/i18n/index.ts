import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { Language } from '../features/ui/uiSlice';
import en from './locales/en.json';
import es from './locales/es.json';

export const resources = { es: { translation: es }, en: { translation: en } } as const;

export function initI18n(language: Language) {
  void i18n.use(initReactI18next).init({
    resources,
    lng: language,
    fallbackLng: 'es',
    interpolation: { escapeValue: false }, // React already escapes output
  });
  return i18n;
}

export default i18n;
