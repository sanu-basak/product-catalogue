import { describe, expect, it, vi } from 'vitest';
import { SnapshotProductRepository } from '../src/products/snapshotProductRepository.js';
import { UpstreamError } from '../src/domain/errors.js';
import { fixtureProducts } from './helpers.js';

describe('SnapshotProductRepository', () => {
  it('loads once within the TTL, including for concurrent callers', async () => {
    const load = vi.fn(async () => fixtureProducts());
    const repo = new SnapshotProductRepository(load, 60_000);
    await Promise.all([repo.getById('1'), repo.listCategories(), repo.search('ssd')]);
    await repo.getById('2');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('reloads after the TTL expires', async () => {
    let now = 0;
    const load = vi.fn(async () => fixtureProducts());
    const repo = new SnapshotProductRepository(load, 1000, () => now);
    await repo.getById('1');
    now = 1500;
    await repo.getById('1');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('serves stale products when a refresh fails', async () => {
    let now = 0;
    const onStale = vi.fn();
    const load = vi
      .fn<() => Promise<ReturnType<typeof fixtureProducts>>>()
      .mockResolvedValueOnce(fixtureProducts())
      .mockRejectedValueOnce(new UpstreamError('down'));
    const repo = new SnapshotProductRepository(load, 1000, () => now, onStale);
    await repo.getById('1');
    now = 1500;
    expect(await repo.getById('1')).not.toBeNull();
    expect(onStale).toHaveBeenCalledOnce();
  });

  it('propagates the error when there is nothing cached', async () => {
    const repo = new SnapshotProductRepository(async () => {
      throw new UpstreamError('down');
    }, 1000);
    await expect(repo.listCategories()).rejects.toBeInstanceOf(UpstreamError);
  });
});
