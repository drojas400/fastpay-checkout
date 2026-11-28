import { useTranslation } from 'react-i18next';
import { useAppSelector } from '../../app/hooks';
import { formatUsd } from '../../shared/format/money';
import { toUsdReference } from './pricing';

interface Props {
  amountInCents: number;
  className?: string;
}

/**
 * Shows "≈ US$111.45 · Charged in COP" for English-speaking customers only.
 * Spanish customers (Colombia) see pesos only, to keep the UI clean.
 */
export function UsdReference({ amountInCents, className }: Props) {
  const { t } = useTranslation();
  const language = useAppSelector((state) => state.ui.language);
  const rate = useAppSelector((state) => state.checkout.config?.exchangeRate ?? null);
  const usd = toUsdReference(amountInCents, rate);
  if (language !== 'en' || usd === null) return null;

  return (
    <span className={className} title={t('checkout.usdRateSource', { rate: rate?.copPerUsd, date: rate?.validFrom })}>
      ≈ {formatUsd(usd, language)} · {t('checkout.chargedInCop')}
    </span>
  );
}
