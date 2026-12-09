import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createRoutes, type RouteDeps } from './http/routes.js';
import { errorHandler, notFoundHandler } from './http/errors.js';
import type { Logger } from './logger.js';

export interface AppOptions extends RouteDeps {
  logger: Logger;
  corsOrigins: string[];
  trustProxyHops: number;
}

/** Builds the HTTP app from already-constructed services (no I/O here). */
export function createApp({ logger, corsOrigins, trustProxyHops, ...routeDeps }: AppOptions): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', trustProxyHops);
  app.use(helmet());
  app.use(cors({ origin: corsOrigins, methods: ['GET', 'POST'] }));
  app.use(express.json({ limit: '10kb' }));

  app.use('/api', createRoutes(routeDeps));
  app.use(notFoundHandler());
  app.use(errorHandler(logger));

  return app;
}
