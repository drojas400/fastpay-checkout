import { useTranslation } from 'react-i18next';
import styles from './App.module.css';
import { ProductsPage } from './features/products/ProductsPage';
import type { Product } from './features/products/types';
import { LanguageSwitcher } from './shared/components/LanguageSwitcher';

// Wired to the checkout flow (card + delivery modal) in the next feature.
const startCheckout = (_product: Product) => undefined;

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
        <ProductsPage onPay={startCheckout} />
      </main>
    </div>
  );
}
