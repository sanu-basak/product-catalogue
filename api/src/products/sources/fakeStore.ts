import { z } from 'zod';
import type { Product } from '../../domain/product.js';
import { UpstreamError } from '../../domain/errors.js';
import { slugify, toDisplayName } from '../text.js';
import type { ProductLoader } from '../snapshotProductRepository.js';

/**
 * Adapter for https://fakestoreapi.com. This is the only file that knows the
 * Fake Store response shape. The response is validated, so an upstream change
 * fails loudly here instead of leaking malformed data to the client.
 */
const fakeStoreProductSchema = z.object({
  id: z.number(),
  title: z.string(),
  price: z.number(),
  description: z.string(),
  category: z.string(),
  image: z.string().url(),
  rating: z.object({ rate: z.number(), count: z.number() }).optional(),
});

export type FakeStoreProduct = z.infer<typeof fakeStoreProductSchema>;

export function mapFakeStoreProduct(raw: FakeStoreProduct): Product {
  return {
    id: String(raw.id),
    title: raw.title.trim(),
    description: raw.description.trim(),
    // Fake Store does not state a currency; it is assumed to be USD.
    price: { amount: raw.price, currency: 'USD' },
    imageUrl: raw.image,
    category: { slug: slugify(raw.category), name: toDisplayName(raw.category) },
    rating: raw.rating ? { average: raw.rating.rate, count: raw.rating.count } : null,
  };
}

export interface FakeStoreOptions {
  baseUrl: string;
  timeoutMs: number;
  fetchFn?: typeof fetch;
}

export function createFakeStoreLoader({
  baseUrl,
  timeoutMs,
  fetchFn = fetch,
}: FakeStoreOptions): ProductLoader {
  const url = new URL('/products', baseUrl).toString();

  return async () => {
    let response: Response;
    try {
      response = await fetchFn(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw new UpstreamError('Product source is unreachable', { cause: error });
    }

    if (!response.ok) {
      throw new UpstreamError(`Product source responded with HTTP ${response.status}`);
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      throw new UpstreamError('Product source returned invalid JSON', { cause: error });
    }
    return parseFakeStoreProducts(body);
  };
}

/** Validates a Fake Store `/products` payload and maps it to domain products. */
export function parseFakeStoreProducts(body: unknown): Product[] {
  const parsed = z.array(fakeStoreProductSchema).safeParse(body);
  if (!parsed.success) {
    throw new UpstreamError('Product source returned an unexpected payload', {
      cause: parsed.error,
    });
  }
  return parsed.data.map(mapFakeStoreProduct);
}
