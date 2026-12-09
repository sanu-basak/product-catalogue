import 'dotenv/config'; // loads api/.env if present; a no-op in Docker
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createServices } from './container.js';
import { createLogger } from './logger.js';

const config = loadConfig();
const logger = createLogger(config.LOG_LEVEL);
const services = createServices(config, logger);

const app = createApp({
  ...services,
  logger,
  corsOrigins: config.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean),
  trustProxyHops: config.TRUST_PROXY_HOPS,
  enquiryRateLimitPerMinute: config.ENQUIRY_RATE_LIMIT_PER_MINUTE,
});

const server = app.listen(config.PORT, () => {
  logger.info(
    { port: config.PORT, productSource: config.PRODUCT_SOURCE, emailTransport: config.EMAIL_TRANSPORT },
    'API listening',
  );
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    logger.info({ signal }, 'Shutting down');
    server.close(() => process.exit(0));
  });
}
