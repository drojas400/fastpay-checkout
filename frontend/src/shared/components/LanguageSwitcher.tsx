import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { LANGUAGES, languageChanged, type Language } from '../../features/ui/uiSlice';
import styles from './LanguageSwitcher.module.css';

/** Keeps Redux (source of truth, persisted) and i18next in sync. */
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const language = useAppSelector((state) => state.ui.language);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (i18n.language !== language) void i18n.changeLanguage(language);
    document.documentElement.lang = language;
  }, [language, i18n]);

  return (
    <div className={styles.switcher} role="group" aria-label={t('language.label')}>
      {LANGUAGES.map((code: Language) => (
        <button
          key={code}
          type="button"
          className={styles.option}
          aria-pressed={language === code}
          onClick={() => dispatch(languageChanged(code))}
          title={t(`language.${code}`)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
