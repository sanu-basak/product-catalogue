import type { Category, Product } from '../domain/product.js';

/**
 * Port for the product data source.
 *
 * Search and category filtering are part of the port (not done by callers over
 * a full list) so that a future source with thousands of products - a database,
 * a PIM, a search index - can push them down to where the data lives.
 */
export interface ProductRepository {
  listCategories(): Promise<Category[]>;
  listByCategory(categorySlug: string): Promise<Product[]>;
  getById(id: string): Promise<Product | null>;
  /** Products whose text matches every term in `query` (case-insensitive). */
  search(query: string): Promise<Product[]>;
}
