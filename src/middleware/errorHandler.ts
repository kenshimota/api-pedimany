import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../errors/httpError';

interface ErrorLike {
  status?: unknown;
  statusCode?: unknown;
  type?: unknown;
}

interface ClientError {
  code: string;
  message: string;
}

/**
 * Narrows an unknown thrown value to the optional properties inspected by the
 * error handler.
 *
 * @param error - Thrown error value.
 * @returns Error-like object when the value is not null, otherwise undefined.
 */
function toErrorLike(error: unknown): ErrorLike | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }

  return error as ErrorLike;
}

/**
 * Extracts the HTTP status code from a thrown error when present.
 *
 * @param error - Thrown error value.
 * @returns HTTP status code between 400 and 599, or 500 by default.
 */
function resolveStatus(error: unknown): number {
  const candidate = toErrorLike(error);

  if (!candidate) {
    return 500;
  }

  const status = typeof candidate.status === 'number' ? candidate.status : candidate.statusCode;

  if (typeof status === 'number' && status >= 400 && status <= 599) {
    return status;
  }

  return 500;
}

/**
 * Reads the machine-readable error type attached by Express body parsers.
 *
 * @param error - Thrown error value.
 * @returns Error type string when available.
 */
function resolveErrorType(error: unknown): string | undefined {
  const candidate = toErrorLike(error);
  return typeof candidate?.type === 'string' ? candidate.type : undefined;
}

/**
 * Builds a safe client-facing error payload without leaking internals.
 *
 * @param status - HTTP status code.
 * @param errorType - Optional body-parser error type.
 * @returns Error code and message safe to return to clients.
 */
function buildClientError(status: number, errorType?: string): ClientError {
  if (status === 413 || errorType === 'entity.too.large') {
    return { code: 'PAYLOAD_TOO_LARGE', message: 'Payload too large' };
  }

  if (status === 400) {
    return errorType === 'entity.parse.failed'
      ? { code: 'INVALID_JSON', message: 'Invalid JSON payload' }
      : { code: 'BAD_REQUEST', message: 'Request could not be processed' };
  }

  if (status === 401) {
    return { code: 'UNAUTHORIZED', message: 'Unauthorized' };
  }

  if (status === 403) {
    return { code: 'FORBIDDEN', message: 'Forbidden' };
  }

  return { code: 'REQUEST_ERROR', message: 'Request could not be processed' };
}

/**
 * Handles requests that do not match any API route.
 *
 * @param _req - Incoming request.
 * @param res - Outgoing response.
 */
export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Resource not found' },
  });
}

/**
 * Express error middleware that hides stack traces and internal details.
 *
 * @param error - Thrown error value.
 * @param _req - Incoming request.
 * @param res - Outgoing response.
 * @param next - Express next callback.
 */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof HttpError && error.status >= 400 && error.status <= 599) {
    if (error.headers) {
      for (const [name, value] of Object.entries(error.headers)) {
        res.setHeader(name, value);
      }
    }
    res.status(error.status).json({
      error: { code: error.code, message: error.message },
    });
    return;
  }

  const status = resolveStatus(error);
  const errorType = resolveErrorType(error);

  if (status >= 500) {
    res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
    });
    return;
  }

  const clientStatus = errorType === 'entity.too.large' ? 413 : status;
  res.status(clientStatus).json({ error: buildClientError(clientStatus, errorType) });
}
