import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './App.module.css';
import { useAppDispatch, useAppSelector } from './app/hooks';
import { CheckoutModal } from './features/checkout/CheckoutModal';
import { checkoutStarted, fetchCheckoutConfig, payTransaction } from './features/checkout/checkoutSlice';
import { ResultScreen } from './features/checkout/ResultScreen';
import { SummaryBackdrop } from './features/checkout/SummaryBackdrop';
import { ProductsPage } from './features/products/ProductsPage';
import type { Product } from './features/products/types';
import { LanguageSwitcher } from './shared/components/LanguageSwitcher';

/**
 * 5-step flow: 1. product page -> 2. card/delivery modal -> 3. summary
 * backdrop -> 4. final status -> 5. product page (stock updated).
 */
export default function App() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { step, productId, card, config, paying } = useAppSelector((state) => state.checkout);
  const product = useAppSelector((state) => state.products.items.find((p) => p.id === productId));

  useEffect(() => {
    // Non-blocking: provides the fees and the USD reference rate.
    void dispatch(fetchCheckoutConfig());
  }, [dispatch]);

  const startCheckout = (selected: Product) => dispatch(checkoutStarted(selected.id));
  const pay = () => void dispatch(payTransaction());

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
        {step === 'result' ? <ResultScreen /> : <ProductsPage onPay={startCheckout} />}
      </main>

      {step === 'details' && product && <CheckoutModal product={product} />}
      {step === 'summary' && product && card && config && (
        <SummaryBackdrop product={product} config={config} card={card} paying={paying} onPay={pay} />
      )}
    </div>
  );
}
