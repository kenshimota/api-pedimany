import type { CorsOptions } from 'cors';
import type { Env } from './env';

/**
 * Checks whether an incoming request origin may access the API.
 *
 * @param origin - Origin header sent by the client, if any.
 * @param allowedOrigins - Set of explicitly allowlisted origins.
 * @returns True when the request has no Origin or it is allowlisted.
 */
function isOriginAllowed(origin: string | undefined, allowedOrigins: ReadonlySet<string>): boolean {
  return !origin || allowedOrigins.has(origin);
}

/**
 * Builds the CORS policy for browser clients.
 *
 * Requests without an Origin header (server-to-server, curl, health probes) are
 * allowed. Browser origins are only reflected when explicitly allowlisted.
 *
 * @param env - Validated environment configuration.
 * @returns CORS options for the Express application.
 */
export function createCorsOptions(env: Env): CorsOptions {
  const allowedOrigins = new Set(env.corsOrigins);

  return {
    origin(origin, callback) {
      callback(null, isOriginAllowed(origin, allowedOrigins));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
    maxAge: 600,
  };
}
