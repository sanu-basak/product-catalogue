import type { Product } from './api/types';

export function formatPrice({ amount, currency }: Product['price']): string {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
}
