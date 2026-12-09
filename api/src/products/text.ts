import type { Product } from '../domain/product.js';

/** "men's clothing" -> "mens-clothing" */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** "men's clothing" -> "Men's clothing" */
export function toDisplayName(value: string): string {
  const trimmed = value.trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/** "Men's 15\" Laptop-Bag" -> ["mens", "15", "laptop", "bag"] */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * True when every search term is the start of some word in the product's
 * title, description or category name. Matching word starts (not arbitrary
 * substrings) stops "men" matching "women" while "jack" still finds
 * "jacket". An empty query matches nothing.
 */
export function matchesQuery(product: Product, query: string): boolean {
  const terms = tokenize(query);
  if (terms.length === 0) return false;
  const words = tokenize([product.title, product.description, product.category.name].join(' '));
  return terms.every((term) => words.some((word) => word.startsWith(term)));
}
