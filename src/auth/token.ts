import { createHash, randomBytes } from 'node:crypto';

const SESSION_TOKEN_BYTES = 32;

/**
 * Hashes a session token with SHA-256 before storage or lookup.
 *
 * @param token - Raw opaque bearer token.
 * @returns Lowercase hexadecimal SHA-256 digest.
 */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Generates a cryptographically random opaque session token and its hash.
 *
 * The raw token is returned once to the client; only the hash is persisted.
 *
 * @returns Raw token and its SHA-256 hash.
 */
export function generateSessionToken(): { token: string; tokenHash: string } {
  const token = randomBytes(SESSION_TOKEN_BYTES).toString('base64url');
  return { token, tokenHash: hashSessionToken(token) };
}
