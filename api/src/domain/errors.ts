/** Errors the domain raises; the HTTP layer maps them to status codes. */

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

/** A dependency we do not control (product source, email provider) failed. */
export class UpstreamError extends Error {
  constructor(
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'UpstreamError';
  }
}
