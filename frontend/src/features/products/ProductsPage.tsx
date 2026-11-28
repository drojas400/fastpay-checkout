import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { ProductCard } from './ProductCard';
import styles from './ProductsPage.module.css';
import { fetchProducts } from './productsSlice';
import type { Product } from './types';

interface Props {
  onPay: (product: Product) => void;
}

export function ProductsPage({ onPay }: Props) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { items, status, errorCode } = useAppSelector((state) => state.products);

  useEffect(() => {
    void dispatch(fetchProducts());
  }, [dispatch]);

  return (
    <section aria-labelledby="products-title">
      <h1 id="products-title" className={styles.title}>
        {t('products.title')}
      </h1>

      {status === 'failed' && (
        <div role="alert" className={styles.error}>
          <p>{t([`errors.${errorCode}`, 'errors.generic'])}</p>
          <button type="button" onClick={() => void dispatch(fetchProducts())}>
            {t('actions.retry')}
          </button>
        </div>
      )}

      {status === 'loading' && items.length === 0 && (
        <div className={styles.grid} aria-busy="true" aria-label={t('products.loading')}>
          {[0, 1, 2].map((key) => (
            <div key={key} className={styles.skeleton} />
          ))}
        </div>
      )}

      {items.length > 0 && (
        <div className={styles.grid}>
          {items.map((product, index) => (
            <ProductCard key={product.id} product={product} priority={index === 0} onPay={onPay} />
          ))}
        </div>
      )}
    </section>
  );
}
