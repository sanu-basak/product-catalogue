import type { Category, Product } from '../domain/product.js';
import type { ProductRepository } from './productRepository.js';
import { matchesQuery } from './text.js';

export type ProductLoader = () => Promise<Product[]>;

interface Snapshot {
  products: Product[];
  loadedAt: number;
}

/**
 * A ProductRepository over a small, fully-loaded product list, refreshed after
 * `ttlMs`. Suits sources with no server-side search (Fake Store) or a static
 * fixture. Concurrent callers share one in-flight load; if a refresh fails the
 * previous snapshot keeps being served (for another TTL) rather than taking
 * the site down.
 */
export class SnapshotProductRepository implements ProductRepository {
  private snapshot: Snapshot | null = null;
  private inFlight: Promise<Product[]> | null = null;

  constructor(
    private readonly load: ProductLoader,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
    private readonly onStaleServe?: (error: unknown) => void,
  ) {}

  async listCategories(): Promise<Category[]> {
    const products = await this.products();
    const bySlug = new Map<string, Category>();
    for (const { category } of products) bySlug.set(category.slug, category);
    return [...bySlug.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  async listByCategory(categorySlug: string): Promise<Product[]> {
    const products = await this.products();
    return products.filter((p) => p.category.slug === categorySlug);
  }

  async getById(id: string): Promise<Product | null> {
    const products = await this.products();
    return products.find((p) => p.id === id) ?? null;
  }

  async search(query: string): Promise<Product[]> {
    const products = await this.products();
    return products.filter((p) => matchesQuery(p, query));
  }

  private async products(): Promise<Product[]> {
    const fresh = this.snapshot && this.now() - this.snapshot.loadedAt < this.ttlMs;
    if (fresh) return this.snapshot!.products;

    this.inFlight ??= this.load()
      .then((products) => {
        this.snapshot = { products, loadedAt: this.now() };
        return products;
      })
      .catch((error: unknown) => {
        if (!this.snapshot) throw error;
        // Serve stale data and back off for another TTL rather than
        // hammering a failing source on every request.
        this.onStaleServe?.(error);
        this.snapshot = { ...this.snapshot, loadedAt: this.now() };
        return this.snapshot.products;
      })
      .finally(() => {
        this.inFlight = null;
      });

    return this.inFlight;
  }
}
