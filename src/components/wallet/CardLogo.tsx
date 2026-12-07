const COLORS: Partial<Record<string, string>> = {
  visa: 'text-chart-2',
  mastercard: 'text-feedback-error-text',
  amex: 'text-primary',
};

const LABELS: Partial<Record<string, string>> = {
  visa: 'VISA',
  mastercard: 'MC',
  amex: 'AMEX',
};

/** Stripe's brand name, such as visa; other brands show their name. */
export function CardLogo({ brand }: { brand: string }) {
  return (
    <span className={`text-label-sm ${COLORS[brand] ?? 'text-text-tertiary'}`}>
      {LABELS[brand] ?? brand.toUpperCase()}
    </span>
  );
}
