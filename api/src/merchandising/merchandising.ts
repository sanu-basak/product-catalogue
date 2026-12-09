import { readFileSync } from 'node:fs';
import { z } from 'zod';

/**
 * Editorial "top rated" choices. Kept separate from the product source because
 * they belong to the business, not to whoever supplies product data: they
 * survive a change of data source and could later move to a CMS or admin UI
 * behind the same interface.
 */
export interface Merchandising {
  /** Product ids chosen for the home page, in display order. */
  homeTopRatedIds(): string[];
  /** Product ids pinned for a category, in display order (may be empty). */
  categoryTopRatedIds(categorySlug: string): string[];
  /** How many top-rated products a category page shows. */
  categoryTopRatedCount(): number;
}

const merchandisingSchema = z.object({
  topRated: z.object({
    home: z.array(z.string().min(1)).max(20),
    categories: z.record(z.array(z.string().min(1))).default({}),
    categoryCount: z.number().int().min(1).max(12).default(3),
  }),
});

export type MerchandisingConfig = z.infer<typeof merchandisingSchema>;

export class StaticMerchandising implements Merchandising {
  constructor(private readonly config: MerchandisingConfig) {}

  static fromJson(json: unknown): StaticMerchandising {
    return new StaticMerchandising(merchandisingSchema.parse(json));
  }

  static fromFile(filePath: string): StaticMerchandising {
    return StaticMerchandising.fromJson(JSON.parse(readFileSync(filePath, 'utf8')));
  }

  homeTopRatedIds(): string[] {
    return [...this.config.topRated.home];
  }

  categoryTopRatedIds(categorySlug: string): string[] {
    return [...(this.config.topRated.categories[categorySlug] ?? [])];
  }

  categoryTopRatedCount(): number {
    return this.config.topRated.categoryCount;
  }
}
