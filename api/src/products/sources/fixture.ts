import { readFile } from 'node:fs/promises';
import { UpstreamError } from '../../domain/errors.js';
import type { ProductLoader } from '../snapshotProductRepository.js';
import { parseFakeStoreProducts } from './fakeStore.js';

/**
 * Loads products from a local JSON file in Fake Store's `/products` shape.
 * Used for offline development, CI and demos when the public API is down.
 * Swapping sources is a config change: PRODUCT_SOURCE=fixture.
 */
export function createFixtureLoader(filePath: string): ProductLoader {
  return async () => {
    let body: unknown;
    try {
      body = JSON.parse(await readFile(filePath, 'utf8'));
    } catch (error) {
      throw new UpstreamError(`Could not read product fixture at ${filePath}`, { cause: error });
    }
    return parseFakeStoreProducts(body);
  };
}
