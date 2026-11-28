import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { formatMoney } from '../../shared/format/money';
import type { Product } from '../products/types';
import { CardBrandBadge } from './CardBrandBadge';
import { backToDetails } from './checkoutSlice';
import { priceBreakdown } from './pricing';
import styles from './SummaryBackdrop.module.css';
import type { CheckoutConfig, TokenizedCard } from './types';
import { UsdReference } from './UsdReference';

interface Props {
  product: Product;
  config: CheckoutConfig;
  card: TokenizedCard;
  paying?: boolean;
  onPay: () => void;
}

/**
 * Material "backdrop" pattern: the product stays visible on the back layer
 * while the front layer slides up with the payment summary.
 */
export function SummaryBackdrop({ product, config, card, paying = false, onPay }: Props) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const language = useAppSelector((state) => state.ui.language);
  const { quantity, delivery, payErrorCode } = useAppSelector((state) => state.checkout);
  const amounts = priceBreakdown(product, quantity, config.fees);
  const money = (cents: number) => formatMoney(cents, language, config.fees.currency);
  const brand = card.brand === 'VISA' || card.brand === 'MASTERCARD' ? card.brand : null;

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-labelledby="summary-title">
      <div className={styles.backLayer} aria-hidden="true">
        <img src={product.images.large} alt="" />
      </div>

      <section className={styles.frontLayer}>
        <span className={styles.handle} aria-hidden="true" />
        <h2 id="summary-title">{t('summary.title')}</h2>

        <dl className={styles.lines}>
          <div>
            <dt>
              {product.name[language]} × {quantity}
            </dt>
            <dd>{money(amounts.productAmountInCents)}</dd>
          </div>
          <div>
            <dt>{t('summary.baseFee')}</dt>
            <dd>{money(amounts.baseFeeInCents)}</dd>
          </div>
          <div>
            <dt>{t('summary.deliveryFee')}</dt>
            <dd>{money(amounts.deliveryFeeInCents)}</dd>
          </div>
          <div className={styles.total}>
            <dt>{t('summary.total')}</dt>
            <dd>
              {money(amounts.totalInCents)}
              <UsdReference amountInCents={amounts.totalInCents} className={styles.usd} />
            </dd>
          </div>
        </dl>

        <div className={styles.details}>
          <p>
            <span className={styles.label}>{t('summary.paymentMethod')}</span>
            <span>
              <CardBrandBadge brand={brand} /> •••• {card.lastFour}
            </span>
          </p>
          <p>
            <span className={styles.label}>{t('summary.shipTo')}</span>
            <span>
              {delivery.fullName} · {delivery.address}, {delivery.city}, {delivery.region}
            </span>
          </p>
        </div>

        {payErrorCode && (
          <p role="alert" className={styles.alert}>
            {t([`errors.${payErrorCode}`, 'errors.generic'])}
          </p>
        )}

        <button type="button" className={styles.pay} onClick={onPay} disabled={paying}>
          {paying ? t('summary.processing') : t('summary.pay', { amount: money(amounts.totalInCents) })}
        </button>
        <button type="button" className={styles.edit} onClick={() => dispatch(backToDetails())} disabled={paying}>
          {t('summary.edit')}
        </button>
      </section>
    </div>
  );
}
