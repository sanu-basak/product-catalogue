import { describe, expect, it, vi } from 'vitest';
import { createFakeStoreLoader, mapFakeStoreProduct } from '../src/products/sources/fakeStore.js';
import { UpstreamError } from '../src/domain/errors.js';

const raw = {
  id: 1,
  title: ' Backpack ',
  price: 109.95,
  description: 'Fits 15" laptops',
  category: "men's clothing",
  image: 'https://fakestoreapi.com/img/1.jpg',
  rating: { rate: 3.9, count: 120 },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('mapFakeStoreProduct', () => {
  it('maps the Fake Store shape onto the catalogue model', () => {
    expect(mapFakeStoreProduct(raw)).toEqual({
      id: '1',
      title: 'Backpack',
      description: 'Fits 15" laptops',
      price: { amount: 109.95, currency: 'USD' },
      imageUrl: 'https://fakestoreapi.com/img/1.jpg',
      category: { slug: 'mens-clothing', name: "Men's clothing" },
      rating: { average: 3.9, count: 120 },
    });
  });
});

describe('createFakeStoreLoader', () => {
  const options = { baseUrl: 'https://fakestore.test', timeoutMs: 100 };

  it('requests /products and maps the result', async () => {
    const fetchFn = vi.fn(async () => jsonResponse([raw]));
    const products = await createFakeStoreLoader({ ...options, fetchFn })();
    expect(fetchFn).toHaveBeenCalledWith('https://fakestore.test/products', expect.anything());
    expect(products).toHaveLength(1);
  });

  it('throws UpstreamError on a non-2xx response', async () => {
    const fetchFn = vi.fn(async () => jsonResponse({}, 503));
    await expect(createFakeStoreLoader({ ...options, fetchFn })()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('throws UpstreamError when the payload shape changes', async () => {
    const fetchFn = vi.fn(async () => jsonResponse([{ id: 'x' }]));
    await expect(createFakeStoreLoader({ ...options, fetchFn })()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('throws UpstreamError when the network fails', async () => {
    const fetchFn = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    await expect(createFakeStoreLoader({ ...options, fetchFn })()).rejects.toBeInstanceOf(UpstreamError);
  });
});
