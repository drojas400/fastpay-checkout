import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { formatMoney } from '../../shared/format/money';
import { fetchProducts } from '../products/productsSlice';
import { checkoutFinished, paymentNotReceived, recoverTransaction, refreshTransaction } from './checkoutSlice';
import styles from './ResultScreen.module.css';
import type { TransactionStatus } from './types';

export const POLL_INTERVAL_MS = 2000;
export const MAX_POLLS = 60; // ~2 minutes, then the customer can come back later
export const REDIRECT_SECONDS = 10;
/** A request interrupted by a reload may still be processing (gateway timeout is 8 s). */
export const MAX_RECOVERY_ATTEMPTS = 6;

const ICONS: Record<TransactionStatus, string> = {
  APPROVED: '✓',
  DECLINED: '✕',
  VOIDED: '✕',
  ERROR: '!',
  PENDING: '',
};

/** Step 4: final status of the payment, then back to the product page. */
export function ResultScreen() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const language = useAppSelector((state) => state.ui.language);
  const { transactionId, transaction, paymentKey } = useAppSelector((state) => state.checkout);
  const { items: products, status: productsStatus } = useAppSelector((state) => state.products);
  const [polls, setPolls] = useState(0);
  const [notFound, setNotFound] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(REDIRECT_SECONDS);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const status: TransactionStatus = transaction?.status ?? 'PENDING';
  const isFinal = status !== 'PENDING' && transaction?.id === transactionId;
  const product = products.find((p) => p.id === transaction?.productId);

  const backToStore = useCallback(() => {
    dispatch(checkoutFinished());
    void dispatch(fetchProducts()); // stock was updated by the purchase
  }, [dispatch]);

  // After a reload the catalog is not loaded yet: needed to name the product.
  useEffect(() => {
    if (productsStatus === 'idle') void dispatch(fetchProducts());
  }, [dispatch, productsStatus]);

  // Reloaded while paying: look the payment up by its idempotency key.
  useEffect(() => {
    if (transactionId || !paymentKey) return;
    const timer = setTimeout(
      async () => {
        const result = await dispatch(recoverTransaction(paymentKey));
        if (recoverTransaction.fulfilled.match(result)) return;
        if (polls + 1 >= MAX_RECOVERY_ATTEMPTS) dispatch(paymentNotReceived());
        else setPolls((n) => n + 1);
      },
      polls === 0 ? 0 : POLL_INTERVAL_MS,
    );
    return () => clearTimeout(timer);
  }, [dispatch, transactionId, paymentKey, polls]);

  // Poll while the payment is being processed (or after a page refresh).
  useEffect(() => {
    if (!transactionId || isFinal || notFound || polls >= MAX_POLLS) return;
    const timer = setTimeout(
      async () => {
        const result = await dispatch(refreshTransaction(transactionId));
        if (refreshTransaction.rejected.match(result) && result.payload === 'TRANSACTION_NOT_FOUND') setNotFound(true);
        setPolls((n) => n + 1);
      },
      transaction?.id === transactionId ? POLL_INTERVAL_MS : 0,
    );
    return () => clearTimeout(timer);
  }, [dispatch, transactionId, transaction, isFinal, notFound, polls]);

  // Final status: announce it and return to the store automatically.
  useEffect(() => {
    if (!isFinal) return;
    headingRef.current?.focus();
    if (secondsLeft <= 0) {
      backToStore();
      return;
    }
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [isFinal, secondsLeft, backToStore]);

  if (notFound) {
    return (
      <section className={styles.card} aria-live="polite">
        <h1 className={styles.title}>{t('result.notFound')}</h1>
        <button type="button" className={styles.primary} onClick={backToStore}>
          {t('result.backToStore')}
        </button>
      </section>
    );
  }

  const tone = status === 'APPROVED' ? styles.approved : status === 'PENDING' ? styles.pending : styles.failed;
  const money = (cents: number) => formatMoney(cents, language, transaction?.currency);

  return (
    <section className={styles.card} aria-live="polite" aria-busy={!isFinal}>
      <div className={`${styles.badge} ${tone}`} aria-hidden="true">
        {status === 'PENDING' ? <span className={styles.spinner} /> : ICONS[status]}
      </div>
      <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
        {t(`result.title.${status}`)}
      </h1>
      <p className={styles.message}>{t(`result.message.${status}`)}</p>
      {!isFinal && polls >= MAX_POLLS && <p className={styles.message}>{t('result.stillPending')}</p>}

      {transaction && (
        <dl className={styles.details}>
          <div>
            <dt>{t('result.reference')}</dt>
            <dd>{transaction.reference}</dd>
          </div>
          {product && (
            <div>
              <dt>{t('result.product')}</dt>
              <dd>
                {product.name[language]} × {transaction.quantity}
              </dd>
            </div>
          )}
          <div>
            <dt>{t('summary.total')}</dt>
            <dd>{money(transaction.amounts.totalInCents)}</dd>
          </div>
          {transaction.statusMessage && status !== 'APPROVED' && (
            <div>
              <dt>{t('result.detail')}</dt>
              <dd>{transaction.statusMessage}</dd>
            </div>
          )}
        </dl>
      )}

      {(isFinal || polls >= MAX_POLLS) && (
        <>
          <button type="button" className={styles.primary} onClick={backToStore}>
            {t('result.backToStore')}
          </button>
          {isFinal && <p className={styles.countdown}>{t('result.redirecting', { count: secondsLeft })}</p>}
        </>
      )}
    </section>
  );
}
