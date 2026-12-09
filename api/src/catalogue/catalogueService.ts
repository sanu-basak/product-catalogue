import type { Category, Product } from '../domain/product.js';
import { NotFoundError } from '../domain/errors.js';
import type { ProductRepository } from '../products/productRepository.js';
import type { Merchandising } from '../merchandising/merchandising.js';
import type { Logger } from '../logger.js';

export interface HomePage {
  topRated: Product[];
}

export interface CategoryPage {
  category: Category;
  topRated: Product[];
  additional: Product[];
}

/** Use cases for browsing the catalogue. Knows nothing about HTTP or sources. */
export class CatalogueService {
  constructor(
    private readonly products: ProductRepository,
    private readonly merchandising: Merchandising,
    private readonly logger: Logger,
  ) {}

  /**
   * The products the business chose as top rated, in their chosen order.
   * Ids that no longer exist in the source are skipped (and logged) rather
   * than breaking the home page.
   */
  async getHome(): Promise<HomePage> {
    const ids = this.merchandising.homeTopRatedIds();
    const found = await Promise.all(ids.map((id) => this.products.getById(id)));
    const missing = ids.filter((_, i) => !found[i]);
    if (missing.length > 0) {
      this.logger.warn({ missing }, 'Home top-rated ids not found in product source');
    }
    return { topRated: found.filter((p): p is Product => p !== null) };
  }

  listCategories(): Promise<Category[]> {
    return this.products.listCategories();
  }

  /**
   * Top rated = products pinned for the category, topped up with the highest
   * customer-rated products. Additional = everything else in the category.
   */
  async getCategory(slug: string): Promise<CategoryPage> {
    const categories = await this.products.listCategories();
    const category = categories.find((c) => c.slug === slug);
    if (!category) throw new NotFoundError(`Category "${slug}" not found`);

    const inCategory = await this.products.listByCategory(slug);
    const count = this.merchandising.categoryTopRatedCount();

    const byId = new Map(inCategory.map((p) => [p.id, p]));
    const pinned = this.merchandising
      .categoryTopRatedIds(slug)
      .map((id) => byId.get(id))
      .filter((p): p is Product => p !== undefined);

    const pinnedIds = new Set(pinned.map((p) => p.id));
    const byCustomerRating = inCategory
      .filter((p) => !pinnedIds.has(p.id))
      .sort(compareByRatingDesc);

    const topRated = [...pinned, ...byCustomerRating].slice(0, count);
    const topRatedIds = new Set(topRated.map((p) => p.id));
    const additional = inCategory.filter((p) => !topRatedIds.has(p.id));

    return { category, topRated, additional };
  }

  async getProduct(id: string): Promise<Product> {
    const product = await this.products.getById(id);
    if (!product) throw new NotFoundError(`Product "${id}" not found`);
    return product;
  }

  search(query: string): Promise<Product[]> {
    return this.products.search(query.trim());
  }
}

function compareByRatingDesc(a: Product, b: Product): number {
  const byAverage = (b.rating?.average ?? 0) - (a.rating?.average ?? 0);
  if (byAverage !== 0) return byAverage;
  return (b.rating?.count ?? 0) - (a.rating?.count ?? 0);
}
