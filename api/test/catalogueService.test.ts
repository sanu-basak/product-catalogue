import { describe, expect, it, vi } from 'vitest';
import { CatalogueService } from '../src/catalogue/catalogueService.js';
import { StaticMerchandising } from '../src/merchandising/merchandising.js';
import { SnapshotProductRepository } from '../src/products/snapshotProductRepository.js';
import { NotFoundError } from '../src/domain/errors.js';
import type { Logger } from '../src/logger.js';
import { fixtureProducts } from './helpers.js';

function service(merch: { home?: string[]; categories?: Record<string, string[]>; categoryCount?: number }) {
  const logger: Logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const repo = new SnapshotProductRepository(async () => fixtureProducts(), 60_000);
  const merchandising = new StaticMerchandising({
    topRated: { home: merch.home ?? [], categories: merch.categories ?? {}, categoryCount: merch.categoryCount ?? 3 },
  });
  return { svc: new CatalogueService(repo, merchandising, logger), logger };
}

describe('CatalogueService.getHome', () => {
  it('skips and logs chosen ids that no longer exist', async () => {
    const { svc, logger } = service({ home: ['1', '404', '2'] });
    const home = await svc.getHome();
    expect(home.topRated.map((p) => p.id)).toEqual(['1', '2']);
    expect(logger.warn).toHaveBeenCalledWith({ missing: ['404'] }, expect.any(String));
  });
});

describe('CatalogueService.getCategory', () => {
  it('falls back to highest customer rating when nothing is pinned', async () => {
    const { svc } = service({ categoryCount: 2 });
    const page = await svc.getCategory('womens-clothing');
    // 18 (4.7) and 19 (4.5) are the best rated women's clothing products.
    expect(page.topRated.map((p) => p.id)).toEqual(['18', '19']);
    expect(page.additional.map((p) => p.id)).toEqual(['15', '16', '17', '20']);
  });

  it('puts pinned products first and tops up by rating', async () => {
    const { svc } = service({ categories: { jewelery: ['8'] }, categoryCount: 2 });
    const page = await svc.getCategory('jewelery');
    expect(page.topRated.map((p) => p.id)).toEqual(['8', '5']);
  });

  it('ignores pinned ids that belong to another category', async () => {
    const { svc } = service({ categories: { jewelery: ['1'] }, categoryCount: 1 });
    const page = await svc.getCategory('jewelery');
    expect(page.topRated.map((p) => p.id)).toEqual(['5']);
  });

  it('never lists a product as both top rated and additional', async () => {
    const { svc } = service({ categories: { electronics: ['11', '12'] } });
    const page = await svc.getCategory('electronics');
    const top = new Set(page.topRated.map((p) => p.id));
    expect(page.additional.some((p) => top.has(p.id))).toBe(false);
    expect(page.topRated.length + page.additional.length).toBe(6);
  });

  it('throws NotFoundError for an unknown category', async () => {
    const { svc } = service({});
    await expect(svc.getCategory('garden')).rejects.toBeInstanceOf(NotFoundError);
  });
});
