import type { CardBrand } from '../../shared/payment/card';
import styles from './CardBrandBadge.module.css';

const LABELS: Record<CardBrand, string> = { VISA: 'VISA', MASTERCARD: 'Mastercard' };

/** Text badge for the detected brand (no third-party logos are reproduced). */
export function CardBrandBadge({ brand }: { brand: CardBrand | null }) {
  if (!brand) return null;
  return (
    <span className={`${styles.badge} ${styles[brand.toLowerCase()]}`} data-testid="card-brand">
      {LABELS[brand]}
    </span>
  );
}
