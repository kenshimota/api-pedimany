import bcrypt from 'bcryptjs';

export const BCRYPT_ROUNDS = 10;
export const DUMMY_PASSWORD_HASH = '$2b$10$GGg3j2otzB1QbaWvsyPxde8LMdOSgLZW21b134L.5QdnvKs..H8Au';

/**
 * Hashes a plain-text password with bcrypt.
 *
 * @param password - Validated plain-text password.
 * @param rounds - Bcrypt cost factor; defaults to the production value.
 * @returns Bcrypt hash safe to persist.
 */
export async function hashPassword(
  password: string,
  rounds: number = BCRYPT_ROUNDS,
): Promise<string> {
  return bcrypt.hash(password, rounds);
}

/**
 * Compares a plain-text password against a stored bcrypt hash.
 *
 * Unknown inputs return false without throwing so callers can use generic
 * authentication errors.
 *
 * @param password - Candidate plain-text password.
 * @param passwordHash - Stored bcrypt hash.
 * @returns True when the password matches the hash.
 */
export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(password, passwordHash);
  } catch {
    return false;
  }
}
