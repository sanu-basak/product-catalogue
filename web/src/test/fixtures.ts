import { vi } from 'vitest';
import type { Product } from '../api/types';

export function product(overrides: Partial<Product> = {}): Product {
  return {
    id: '1',
    title: 'Mens Cotton Jacket',
    description: 'Great outerwear jacket.',
    price: { amount: 55.99, currency: 'USD' },
    imageUrl: 'https://example.com/jacket.jpg',
    category: { slug: 'mens-clothing', name: "Men's clothing" },
    rating: { average: 4.7, count: 500 },
    ...overrides,
  };
}

/** Routes `fetch` calls to canned JSON responses by URL prefix. */
export function mockFetch(routes: Record<string, { status?: number; body: unknown }>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const match = Object.keys(routes)
      .sort((a, b) => b.length - a.length)
      .find((prefix) => url.startsWith(prefix));
    if (!match) throw new Error(`Unexpected fetch: ${url}`);
    const { status = 200, body } = routes[match]!;
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  });
}
