import { useTranslation } from 'react-i18next';
import { useAppSelector } from '../../app/hooks';
import { formatMoney } from '../../shared/format/money';
import { UsdReference } from '../checkout/UsdReference';
import styles from './ProductCard.module.css';
import type { Product } from './types';

const LOW_STOCK_THRESHOLD = 3;

interface Props {
  product: Product;
  /** The first visible image is loaded eagerly to speed up the first paint. */
  priority?: boolean;
  onPay: (product: Product) => void;
}

export function ProductCard({ product, priority = false, onPay }: Props) {
  const { t } = useTranslation();
  const language = useAppSelector((state) => state.ui.language);
  const soldOut = product.stock === 0;
  const lowStock = !soldOut && product.stock <= LOW_STOCK_THRESHOLD;
  const name = product.name[language];

  return (
    <article className={styles.card} aria-labelledby={`product-${product.id}`}>
      <div className={styles.media}>
        <img
          src={product.images.small}
          srcSet={`${product.images.small} 400w, ${product.images.large} 800w`}
          sizes="(min-width: 720px) 360px, 100vw"
          width={400}
          height={400}
          alt={name}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
        />
        {soldOut && <span className={`${styles.badge} ${styles.badgeSoldOut}`}>{t('products.soldOut')}</span>}
      </div>

      <div className={styles.body}>
        <h2 id={`product-${product.id}`} className={styles.name}>
          {name}
        </h2>
        <p className={styles.description}>{product.description[language]}</p>

        <div className={styles.meta}>
          <span className={styles.price}>
            {formatMoney(product.priceInCents, language, product.currency)}
            <UsdReference amountInCents={product.priceInCents} className={styles.usd} />
          </span>
          <span className={lowStock ? `${styles.stock} ${styles.stockLow}` : styles.stock}>
            {soldOut ? t('products.soldOut') : t('products.stock', { count: product.stock })}
          </span>
        </div>

        <button type="button" className={styles.pay} disabled={soldOut} onClick={() => onPay(product)}>
          {t('products.payWithCard')}
        </button>
      </div>
    </article>
  );
}
