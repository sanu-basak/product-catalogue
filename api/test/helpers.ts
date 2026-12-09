import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import type { Product } from '../src/domain/product.js';
import type { EmailMessage, EmailSender } from '../src/email/emailSender.js';
import { parseFakeStoreProducts } from '../src/products/sources/fakeStore.js';
import { SnapshotProductRepository } from '../src/products/snapshotProductRepository.js';
import { StaticMerchandising, type MerchandisingConfig } from '../src/merchandising/merchandising.js';
import { CatalogueService } from '../src/catalogue/catalogueService.js';
import { EnquiryService } from '../src/enquiries/enquiryService.js';
import { createApp } from '../src/app.js';
import { silentLogger } from '../src/logger.js';

const fixturePath = fileURLToPath(new URL('../fixtures/fakestore-products.json', import.meta.url));

/** The 20 real Fake Store products, captured as a fixture. */
export function fixtureProducts(): Product[] {
  return parseFakeStoreProducts(JSON.parse(readFileSync(fixturePath, 'utf8')));
}

export class RecordingEmailSender implements EmailSender {
  sent: EmailMessage[] = [];
  failWith: Error | null = null;

  async send(message: EmailMessage): Promise<void> {
    if (this.failWith) throw this.failWith;
    this.sent.push(message);
  }
}

export const defaultMerchandising: MerchandisingConfig = {
  topRated: {
    home: ['3', '11', '5', '18', '12'],
    categories: { electronics: ['11', '12', '9'] },
    categoryCount: 3,
  },
};

export function buildTestApp(
  options: {
    products?: Product[];
    merchandising?: MerchandisingConfig;
    enquiryRateLimitPerMinute?: number;
  } = {},
) {
  const products = options.products ?? fixtureProducts();
  const repository = new SnapshotProductRepository(async () => products, 60_000);
  const catalogue = new CatalogueService(
    repository,
    new StaticMerchandising(options.merchandising ?? defaultMerchandising),
    silentLogger,
  );
  const email = new RecordingEmailSender();
  const enquiries = new EnquiryService(catalogue, email, 'sales@example.com', silentLogger);
  const app = createApp({
    catalogue,
    enquiries,
    logger: silentLogger,
    corsOrigins: ['http://localhost:5173'],
    trustProxyHops: 0,
    enquiryRateLimitPerMinute: options.enquiryRateLimitPerMinute ?? 100,
  });
  return { app, email, catalogue };
}
