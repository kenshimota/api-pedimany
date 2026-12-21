import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../errors/httpError';

export const ROLE_ADMIN = 'admin';
export const ROLE_MANICURIST = 'manicurist';
export const ROLE_CLIENT = 'client';
export const ROLE_SUPER_ADMIN = 'super_admin';

export interface AuthenticatedActor {
  id: number;
  roles: readonly string[];
  storeId: number | null;
  clientIds: readonly number[];
}

export type AuthenticateMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
) => void | Promise<void>;

declare global {
  namespace Express {
    interface Request {
      actor?: AuthenticatedActor;
      authSessionId?: number;
    }
  }
}

/**
 * Fail-closed authentication middleware that rejects every request with 401.
 *
 * It remains the default when a router is created without an explicit
 * authentication middleware (for example isolated router tests). Production
 * wires the opaque session token middleware instead.
 *
 * @param _req - Incoming request.
 * @param res - Outgoing response.
 */
export const denyUnauthenticated: AuthenticateMiddleware = (_req, res) => {
  res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } });
};

/**
 * Returns the authenticated actor attached by the authentication middleware.
 *
 * @param req - Incoming request.
 * @returns Authenticated actor.
 * @throws HttpError 401 when no actor is present.
 */
export function requireActor(req: Request): AuthenticatedActor {
  if (!req.actor) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Unauthorized');
  }

  return req.actor;
}
