import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { Field } from '../../shared/components/Field';
import { formatMoney } from '../../shared/format/money';
import {
  type CardErrors,
  type CardInput,
  detectBrand,
  formatCardNumber,
  formatExpiry,
  onlyDigits,
  validateCard,
} from '../../shared/payment/card';
import type { Product } from '../products/types';
import { CardBrandBadge } from './CardBrandBadge';
import { checkoutApi } from './checkoutApi';
import styles from './CheckoutModal.module.css';
import {
  cardTokenized,
  checkoutClosed,
  deliveryChanged,
  fetchCheckoutConfig,
  isConfigFresh,
  quantityChanged,
} from './checkoutSlice';
import { type DeliveryErrors, validateDelivery } from './deliveryValidation';
import type { Delivery } from './types';
import { UsdReference } from './UsdReference';

const emptyCard: CardInput = { number: '', holder: '', expiry: '', cvc: '' };

export function CheckoutModal({ product }: { product: Product }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const language = useAppSelector((state) => state.ui.language);
  const checkout = useAppSelector((state) => state.checkout);
  const { quantity, delivery, config, payErrorCode } = checkout;

  // Card data lives ONLY in this component's memory: never in Redux or storage.
  const [card, setCard] = useState<CardInput>(emptyCard);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedData, setAcceptedData] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Errors coming back from a payment attempt (e.g. contracts changed) show here too.
  const [errorCode, setErrorCode] = useState<string | null>(payErrorCode ?? null);
  const firstFieldRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void dispatch(fetchCheckoutConfig());
    firstFieldRef.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && dispatch(checkoutClosed());
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [dispatch]);

  const cardErrors: CardErrors = submitted ? validateCard(card) : {};
  const deliveryErrors: DeliveryErrors = submitted ? validateDelivery(delivery) : {};
  const consentMissing = submitted && (!acceptedTerms || !acceptedData);
  const brand = detectBrand(card.number);
  const maxQuantity = product.stock;
  const name = product.name[language];

  const setDelivery = (key: keyof Delivery, value: string) => dispatch(deliveryChanged({ ...delivery, [key]: value }));
  const errorText = (field: string, code?: string) => (code ? t(`checkout.errors.${field}.${code}`) : undefined);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setErrorCode(null);
    const invalid =
      Object.keys(validateCard(card)).length > 0 ||
      Object.keys(validateDelivery(delivery)).length > 0 ||
      !acceptedTerms ||
      !acceptedData ||
      quantity > maxQuantity;
    if (invalid) {
      // Take the customer to the first problem (the form may be scrolled down).
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('[role="dialog"] [aria-invalid="true"]')?.focus(),
      );
      return;
    }

    setSubmitting(true);
    let current = config;
    if (!isConfigFresh(checkout)) {
      const refreshed = await dispatch(fetchCheckoutConfig({ force: true }));
      current = fetchCheckoutConfig.fulfilled.match(refreshed) ? refreshed.payload.config : null;
    }
    if (!current) {
      setSubmitting(false);
      setErrorCode('PAYMENT_GATEWAY_UNAVAILABLE');
      return;
    }
    const result = await checkoutApi.tokenizeCard(current.payment, card);
    setSubmitting(false);
    if (!result.ok) {
      setErrorCode(result.error.code);
      return;
    }
    setCard(emptyCard); // drop the plain card data as soon as we have the token
    dispatch(cardTokenized(result.data));
  }

  return (
    <div className={styles.overlay}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="checkout-title">
        <header className={styles.header}>
          <h2 id="checkout-title">{t('checkout.title')}</h2>
          <button
            type="button"
            className={styles.close}
            aria-label={t('actions.close')}
            onClick={() => dispatch(checkoutClosed())}
          >
            ×
          </button>
        </header>

        <form className={styles.form} onSubmit={(e) => void handleSubmit(e)} noValidate>
          <section className={styles.product} aria-label={t('checkout.productSection')}>
            <img src={product.images.small} alt="" width={64} height={64} />
            <div className={styles.productInfo}>
              <strong>{name}</strong>
              <span>{formatMoney(product.priceInCents, language, product.currency)}</span>
              <UsdReference amountInCents={product.priceInCents} className={styles.usd} />
            </div>
            <div className={styles.quantity} role="group" aria-label={t('checkout.quantity')}>
              <button
                type="button"
                aria-label={t('checkout.decrease')}
                disabled={quantity <= 1}
                onClick={() => dispatch(quantityChanged(quantity - 1))}
              >
                −
              </button>
              <output aria-live="polite">{quantity}</output>
              <button
                type="button"
                aria-label={t('checkout.increase')}
                disabled={quantity >= maxQuantity}
                onClick={() => dispatch(quantityChanged(quantity + 1))}
              >
                +
              </button>
            </div>
          </section>
          {quantity > maxQuantity && <p className={styles.alert}>{t('checkout.notEnoughStock', { count: maxQuantity })}</p>}

          <fieldset className={styles.fieldset}>
            <legend>{t('checkout.cardSection')}</legend>
            <Field
              id="card-number"
              ref={firstFieldRef}
              label={t('checkout.card.number')}
              inputMode="numeric"
              autoComplete="cc-number"
              placeholder="0000 0000 0000 0000"
              value={card.number}
              onChange={(e) => setCard({ ...card, number: formatCardNumber(e.target.value) })}
              error={errorText('number', cardErrors.number)}
              adornment={<CardBrandBadge brand={brand} />}
            />
            <Field
              id="card-holder"
              label={t('checkout.card.holder')}
              autoComplete="cc-name"
              value={card.holder}
              onChange={(e) => setCard({ ...card, holder: e.target.value })}
              error={errorText('holder', cardErrors.holder)}
            />
            <div className={styles.row}>
              <Field
                id="card-expiry"
                label={t('checkout.card.expiry')}
                inputMode="numeric"
                autoComplete="cc-exp"
                placeholder="MM/AA"
                value={card.expiry}
                onChange={(e) => setCard({ ...card, expiry: formatExpiry(e.target.value) })}
                error={errorText('expiry', cardErrors.expiry)}
              />
              <Field
                id="card-cvc"
                label={t('checkout.card.cvc')}
                inputMode="numeric"
                autoComplete="cc-csc"
                type="password"
                maxLength={4}
                value={card.cvc}
                onChange={(e) => setCard({ ...card, cvc: onlyDigits(e.target.value).slice(0, 4) })}
                error={errorText('cvc', cardErrors.cvc)}
              />
            </div>
          </fieldset>

          <fieldset className={styles.fieldset}>
            <legend>{t('checkout.deliverySection')}</legend>
            {(['fullName', 'email', 'phone', 'address', 'city', 'region'] as const).map((key) => (
              <Field
                key={key}
                id={`delivery-${key}`}
                label={t(`checkout.delivery.${key}`)}
                type={key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text'}
                autoComplete={
                  { fullName: 'name', email: 'email', phone: 'tel-national', address: 'street-address', city: 'address-level2', region: 'address-level1' }[key]
                }
                value={delivery[key]}
                onChange={(e) => setDelivery(key, e.target.value)}
                error={errorText(key, deliveryErrors[key])}
              />
            ))}
          </fieldset>

          <fieldset className={styles.consents}>
            <legend className={styles.srOnly}>{t('checkout.consentsSection')}</legend>
            <label>
              <input type="checkbox" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} />
              <span>
                {t('checkout.acceptTerms')}{' '}
                <a href={config?.acceptance.endUserPolicy.url} target="_blank" rel="noopener noreferrer">
                  {t('checkout.termsLink')}
                </a>
              </span>
            </label>
            <label>
              <input type="checkbox" checked={acceptedData} onChange={(e) => setAcceptedData(e.target.checked)} />
              <span>
                {t('checkout.acceptData')}{' '}
                <a href={config?.acceptance.personalDataAuthorization.url} target="_blank" rel="noopener noreferrer">
                  {t('checkout.dataLink')}
                </a>
              </span>
            </label>
            {consentMissing && <span className={styles.consentError}>{t('checkout.errors.consents')}</span>}
          </fieldset>

          {errorCode && (
            <p role="alert" className={styles.alert}>
              {t([`errors.${errorCode}`, 'errors.generic'])}
            </p>
          )}

          <button type="submit" className={styles.submit} disabled={submitting}>
            {submitting ? t('checkout.securing') : t('checkout.continue')}
          </button>
          <p className={styles.secure}>{t('checkout.secureNote')}</p>
        </form>
      </div>
    </div>
  );
}
