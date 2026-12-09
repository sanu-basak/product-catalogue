import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';
import { NotFoundError, UpstreamError } from '../domain/errors.js';
import type { Logger } from '../logger.js';

/** Error body shape shared by every endpoint. */
export interface ApiErrorBody {
  error: {
    code: 'VALIDATION_ERROR' | 'NOT_FOUND' | 'UPSTREAM_UNAVAILABLE' | 'RATE_LIMITED' | 'INTERNAL_ERROR';
    message: string;
    fields?: Record<string, string>;
  };
}

/** Express 4 does not forward rejected promises to the error handler. */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}

export function notFoundHandler(): RequestHandler {
  return (_req, res) => {
    const body: ApiErrorBody = { error: { code: 'NOT_FOUND', message: 'Route not found' } };
    res.status(404).json(body);
  };
}

export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (err: unknown, req, res, _next) => {
    let status = 500;
    let body: ApiErrorBody = {
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
    };

    if (err instanceof ZodError) {
      status = 400;
      body = {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Some fields need attention.',
          fields: Object.fromEntries(
            err.issues.map((issue) => [issue.path.join('.') || '_', issue.message]),
          ),
        },
      };
    } else if (err instanceof NotFoundError) {
      status = 404;
      body = { error: { code: 'NOT_FOUND', message: err.message } };
    } else if (err instanceof UpstreamError) {
      status = 502;
      body = {
        error: {
          code: 'UPSTREAM_UNAVAILABLE',
          message: 'A service we depend on is unavailable. Please try again shortly.',
        },
      };
      logger.error({ err, cause: err.cause, path: req.path }, err.message);
    } else if (isBodyParserError(err)) {
      status = err.status;
      body = { error: { code: 'VALIDATION_ERROR', message: 'Invalid request body.' } };
    } else {
      logger.error({ err, path: req.path }, 'Unhandled error');
    }

    res.status(status).json(body);
  };
}

function isBodyParserError(err: unknown): err is { status: number; type: string } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    'status' in err &&
    typeof (err as { status: unknown }).status === 'number' &&
    (err as { status: number }).status >= 400 &&
    (err as { status: number }).status < 500
  );
}
