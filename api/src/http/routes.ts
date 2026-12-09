import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { CatalogueService } from '../catalogue/catalogueService.js';
import type { EnquiryService } from '../enquiries/enquiryService.js';
import { enquiryInputSchema } from '../enquiries/enquiry.js';
import { asyncHandler, type ApiErrorBody } from './errors.js';

const searchQuerySchema = z.object({
  q: z.string().trim().min(1, 'Enter a search term').max(100),
});

const idParamSchema = z.string().trim().min(1).max(64);
const slugParamSchema = z.string().regex(/^[a-z0-9-]{1,64}$/);

export interface RouteDeps {
  catalogue: CatalogueService;
  enquiries: EnquiryService;
  enquiryRateLimitPerMinute: number;
}

export function createRoutes({ catalogue, enquiries, enquiryRateLimitPerMinute }: RouteDeps): Router {
  const router = Router();

  // Catalogue data changes rarely; let browsers and CDNs cache briefly.
  const cacheable =
    (seconds: number): RequestHandler =>
    (_req, res, next) => {
      res.set('Cache-Control', `public, max-age=${seconds}`);
      next();
    };

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  router.get(
    '/home',
    cacheable(60),
    asyncHandler(async (_req, res) => {
      res.json(await catalogue.getHome());
    }),
  );

  router.get(
    '/categories',
    cacheable(300),
    asyncHandler(async (_req, res) => {
      res.json({ categories: await catalogue.listCategories() });
    }),
  );

  router.get(
    '/categories/:slug',
    cacheable(60),
    asyncHandler(async (req, res) => {
      const slug = slugParamSchema.safeParse(req.params.slug);
      if (!slug.success) {
        const body: ApiErrorBody = { error: { code: 'NOT_FOUND', message: 'Category not found' } };
        res.status(404).json(body);
        return;
      }
      res.json(await catalogue.getCategory(slug.data));
    }),
  );

  router.get(
    '/search',
    cacheable(60),
    asyncHandler(async (req, res) => {
      const { q } = searchQuerySchema.parse(req.query);
      res.json({ query: q, results: await catalogue.search(q) });
    }),
  );

  router.get(
    '/products/:id',
    cacheable(60),
    asyncHandler(async (req, res) => {
      const id = idParamSchema.parse(req.params.id);
      res.json({ product: await catalogue.getProduct(id) });
    }),
  );

  router.post(
    '/enquiries',
    rateLimit({
      windowMs: 60_000,
      limit: enquiryRateLimitPerMinute,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      handler: (_req, res) => {
        const body: ApiErrorBody = {
          error: { code: 'RATE_LIMITED', message: 'Too many enquiries. Please wait a minute and try again.' },
        };
        res.status(429).json(body);
      },
    }),
    asyncHandler(async (req, res) => {
      const input = enquiryInputSchema.parse(req.body ?? {});
      const receipt = await enquiries.submit(input);
      res.status(201).json(receipt);
    }),
  );

  return router;
}
