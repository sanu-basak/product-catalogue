/**
 * The catalogue's own product model.
 *
 * Nothing outside `src/products/sources` knows the shape of any upstream API.
 * Adapters map their source's data into these types, so the HTTP contract and
 * the web client are unaffected when the data source changes.
 */

export interface Category {
  /** URL-safe identifier, e.g. "mens-clothing". Stable across sources. */
  slug: string;
  /** Display name, e.g. "Men's clothing". */
  name: string;
}

export interface Money {
  /** Amount in major units (e.g. 109.95). */
  amount: number;
  /** ISO 4217 code. */
  currency: string;
}

export interface Rating {
  /** Average score from 0 to 5. */
  average: number;
  count: number;
}

export interface Product {
  /** Opaque string id, so future sources can use SKUs or UUIDs. */
  id: string;
  title: string;
  description: string;
  price: Money;
  imageUrl: string;
  category: Category;
  rating: Rating | null;
}
