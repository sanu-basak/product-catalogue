import type { Config } from './config.js';
import type { Logger } from './logger.js';
import { CatalogueService } from './catalogue/catalogueService.js';
import { EnquiryService } from './enquiries/enquiryService.js';
import { StaticMerchandising } from './merchandising/merchandising.js';
import { SnapshotProductRepository, type ProductLoader } from './products/snapshotProductRepository.js';
import type { ProductRepository } from './products/productRepository.js';
import { createFakeStoreLoader } from './products/sources/fakeStore.js';
import { createFixtureLoader } from './products/sources/fixture.js';
import type { EmailSender } from './email/emailSender.js';
import { ConsoleEmailSender } from './email/consoleEmailSender.js';
import { SmtpEmailSender } from './email/smtpEmailSender.js';

/**
 * Composition root: the one place that picks concrete adapters from config.
 * Changing data source or email provider means adding an adapter and a case
 * here; nothing else changes.
 */
export function createServices(config: Config, logger: Logger) {
  const products = createProductRepository(config, logger);
  const merchandising = StaticMerchandising.fromFile(config.MERCHANDISING_PATH);
  const catalogue = new CatalogueService(products, merchandising, logger);
  const email = createEmailSender(config, logger);
  const enquiries = new EnquiryService(catalogue, email, config.SALES_INBOX, logger);
  return { catalogue, enquiries };
}

function createProductRepository(config: Config, logger: Logger): ProductRepository {
  const loaders: Record<Config['PRODUCT_SOURCE'], () => ProductLoader> = {
    fakestore: () =>
      createFakeStoreLoader({
        baseUrl: config.FAKESTORE_BASE_URL,
        timeoutMs: config.FAKESTORE_TIMEOUT_MS,
      }),
    fixture: () => createFixtureLoader(config.PRODUCT_FIXTURE_PATH),
  };
  return new SnapshotProductRepository(
    loaders[config.PRODUCT_SOURCE](),
    config.PRODUCT_CACHE_TTL_SECONDS * 1000,
    Date.now,
    (error) => logger.warn({ err: error }, 'Product refresh failed; serving cached products'),
  );
}

function createEmailSender(config: Config, logger: Logger): EmailSender {
  if (config.EMAIL_TRANSPORT === 'smtp') {
    return new SmtpEmailSender({
      host: config.SMTP_HOST!,
      port: config.SMTP_PORT,
      secure: config.SMTP_SECURE,
      user: config.SMTP_USER,
      pass: config.SMTP_PASS,
      from: config.EMAIL_FROM,
    });
  }
  return new ConsoleEmailSender(logger);
}
