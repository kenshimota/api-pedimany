import type { NextFunction, Request, Response } from 'express';
import type { UserRepository } from '../users/user.repository';
import type { AuthenticateMiddleware } from './actor';
import { hashSessionToken } from './token';
import type { SessionRepository } from './session.repository';

const BEARER_PATTERN = /^Bearer\s+([A-Za-z0-9_-]{20,200})$/i;

export interface AuthenticationDependencies {
  userRepository: Pick<UserRepository, 'findById'>;
  sessionRepository: SessionRepository;
  clock?: () => Date;
}

/**
 * Extracts a bearer token from the Authorization header.
 *
 * @param req - Incoming request.
 * @returns Raw token or null when absent/malformed.
 */
function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;

  if (typeof header !== 'string') {
    return null;
  }

  const match = BEARER_PATTERN.exec(header.trim());
  return match?.[1] ?? null;
}

/**
 * Sends the generic unauthorized response used by the middleware.
 *
 * @param res - Outgoing response.
 */
function sendUnauthorized(res: Response): void {
  res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } });
}

/**
 * Builds the real bearer-token authentication middleware.
 *
 * It validates the opaque token hash, session expiration/revocation and active
 * user, then attaches the current actor loaded from `users`, `user_roles` and
 * `user_clients`. Missing or invalid credentials always fail closed with 401.
 *
 * @param dependencies - User lookup, session repository and optional clock.
 * @returns Express authentication middleware.
 */
export function createAuthenticateMiddleware(
  dependencies: AuthenticationDependencies,
): AuthenticateMiddleware {
  const clock = dependencies.clock ?? (() => new Date());

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req);

      if (!token) {
        sendUnauthorized(res);
        return;
      }

      const session = await dependencies.sessionRepository.findByTokenHash(hashSessionToken(token));
      const now = clock();

      if (!session || session.revokedAt !== null || session.expiresAt.getTime() <= now.getTime()) {
        sendUnauthorized(res);
        return;
      }

      const user = await dependencies.userRepository.findById(session.userId);

      if (!user || !user.active) {
        sendUnauthorized(res);
        return;
      }

      req.actor = {
        id: user.id,
        roles: [...user.roles],
        storeId: user.storeId,
        clientIds: [...user.clientIds],
      };
      req.authSessionId = session.id;
      next();
    } catch (error) {
      next(error);
    }
  };
}
