import { Router, type Request } from 'express';
import type { ClientRepository } from '../clients/client.repository';
import type { UserRepository } from '../users/user.repository';
import { denyUnauthenticated, requireActor, type AuthenticateMiddleware } from './actor';
import { AuthService } from './auth.service';
import type { LoginRateLimiter } from './login.rate-limiter';
import type { SessionRepository } from './session.repository';

export interface AuthRouterDependencies {
  userRepository: UserRepository;
  sessionRepository: SessionRepository;
  clientRepository: ClientRepository;
  authenticate?: AuthenticateMiddleware;
  clock?: () => Date;
  sessionTtlMs?: number;
  rateLimiter?: LoginRateLimiter;
}

/**
 * Extracts a network identifier for login rate limiting.
 *
 * @param req - Incoming request.
 * @returns Remote IP or a generic fallback key.
 */
function resolveClientKey(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? 'unknown';
}

/**
 * Builds the `/api/v1/auth` router with public login/register and protected
 * session routes. Responses are never cached.
 *
 * @param dependencies - Auth repositories, authenticator and tuning options.
 * @returns Express router for authentication and client registration.
 */
export function createAuthRouter(dependencies: AuthRouterDependencies): Router {
  const service = new AuthService({
    userRepository: dependencies.userRepository,
    sessionRepository: dependencies.sessionRepository,
    clientRepository: dependencies.clientRepository,
    clock: dependencies.clock,
    sessionTtlMs: dependencies.sessionTtlMs,
    rateLimiter: dependencies.rateLimiter,
  });
  const authenticate = dependencies.authenticate ?? denyUnauthenticated;
  const router = Router();

  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  router.post('/login', async (req, res) => {
    const result = await service.login(req.body, resolveClientKey(req));
    res.status(200).json({ data: result });
  });

  router.post('/register', async (req, res) => {
    const profile = await service.register(req.body);
    res.status(201).json({ data: profile });
  });

  router.post('/logout', authenticate, async (req, res) => {
    requireActor(req);
    const result = await service.logout(req.authSessionId);
    res.status(200).json({ data: result });
  });

  router.get('/me', authenticate, async (req, res) => {
    const actor = requireActor(req);
    const profile = await service.getProfile(actor.id);
    res.status(200).json({ data: profile });
  });

  router.get('/clients', authenticate, async (req, res) => {
    const actor = requireActor(req);
    const clients = await service.listLinkedClients(actor.id);
    res.status(200).json({ data: clients });
  });

  return router;
}
