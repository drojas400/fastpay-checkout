import { useTranslation } from 'react-i18next';
import styles from './App.module.css';
import { LanguageSwitcher } from './shared/components/LanguageSwitcher';

export default function App() {
  const { t } = useTranslation();
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div>
          <span className={styles.brand}>{t('app.name')}</span>
          <span className={styles.tagline}>{t('app.tagline')}</span>
        </div>
        <LanguageSwitcher />
      </header>
      <main className={styles.main}>
        <p>{t('home.comingSoon')}</p>
      </main>
    </div>
  );
}
