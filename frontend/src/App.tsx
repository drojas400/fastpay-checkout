import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './App.module.css';
import { useAppDispatch, useAppSelector } from './app/hooks';
import { CheckoutModal } from './features/checkout/CheckoutModal';
import { checkoutStarted, fetchCheckoutConfig } from './features/checkout/checkoutSlice';
import { SummaryBackdrop } from './features/checkout/SummaryBackdrop';
import { ProductsPage } from './features/products/ProductsPage';
import type { Product } from './features/products/types';
import { LanguageSwitcher } from './shared/components/LanguageSwitcher';

// The payment itself (transaction + gateway call) is wired in the next feature.
const pay = () => undefined;

export default function App() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { step, productId, card, config } = useAppSelector((state) => state.checkout);
  const product = useAppSelector((state) => state.products.items.find((p) => p.id === productId));

  useEffect(() => {
    // Non-blocking: provides the fees and the USD reference rate.
    void dispatch(fetchCheckoutConfig());
  }, [dispatch]);

  const startCheckout = (selected: Product) => dispatch(checkoutStarted(selected.id));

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

      {step === 'details' && product && <CheckoutModal product={product} />}
      {step === 'summary' && product && card && config && (
        <SummaryBackdrop product={product} config={config} card={card} onPay={pay} />
      )}
    </div>
  );
}
