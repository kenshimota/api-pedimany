const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_MAX_ENTRIES = 10_000;

export interface LoginRateLimitStatus {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface LoginRateLimiter {
  /**
   * Checks whether a login key is currently blocked.
   *
   * @param key - Client/email rate-limit key.
   * @returns Whether the attempt may proceed and retry delay when blocked.
   */
  check(key: string): LoginRateLimitStatus;

  /**
   * Records a failed login attempt for a key.
   *
   * @param key - Client/email rate-limit key.
   */
  recordFailure(key: string): void;

  /**
   * Clears failures for a key after a successful login.
   *
   * @param key - Client/email rate-limit key.
   */
  reset(key: string): void;
}

export interface InMemoryLoginRateLimiterOptions {
  maxAttempts?: number;
  windowMs?: number;
  maxEntries?: number;
  now?: () => number;
}

/**
 * In-memory fixed-window failed-attempt rate limiter for login.
 *
 * Keys are bounded and expired failures are pruned to avoid unbounded memory
 * growth. It has no external dependencies and is injectable for tests.
 */
export class InMemoryLoginRateLimiter implements LoginRateLimiter {
  private readonly failures = new Map<string, number[]>();
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly maxEntries: number;
  private readonly now: () => number;

  /**
   * Creates an in-memory login rate limiter.
   *
   * @param options - Attempt limit, window, entry cap and clock.
   */
  public constructor(options: InMemoryLoginRateLimiterOptions = {}) {
    this.maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
    this.windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
    this.maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
    this.now = options.now ?? Date.now;
  }

  /**
   * Checks whether a key is blocked within the current window.
   *
   * @param key - Client/email rate-limit key.
   * @returns Allowed flag and retry-after seconds when blocked.
   */
  public check(key: string): LoginRateLimitStatus {
    const current = this.now();
    const active = this.prune(key, current);

    if (active.length < this.maxAttempts) {
      return { allowed: true, retryAfterSeconds: 0 };
    }

    const oldest = active[0] ?? current;
    const retryMs = Math.max(0, oldest + this.windowMs - current);
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(retryMs / 1000)) };
  }

  /**
   * Appends a failure timestamp for the key, bounding memory usage.
   *
   * @param key - Client/email rate-limit key.
   */
  public recordFailure(key: string): void {
    const current = this.now();
    const active = this.prune(key, current);
    active.push(current);
    this.failures.set(key, active);
    this.pruneExpiredKeys(current);

    if (this.failures.size > this.maxEntries) {
      const oldestKey = this.failures.keys().next().value;
      if (oldestKey !== undefined) {
        this.failures.delete(oldestKey);
      }
    }
  }

  /**
   * Removes all recorded failures for a key.
   *
   * @param key - Client/email rate-limit key.
   */
  public reset(key: string): void {
    this.failures.delete(key);
  }

  /**
   * Returns active failure timestamps for a key, removing expired entries.
   *
   * @param key - Client/email rate-limit key.
   * @param current - Current epoch milliseconds.
   * @returns Active failure timestamps.
   */
  private prune(key: string, current: number): number[] {
    const cutoff = current - this.windowMs;
    const active = (this.failures.get(key) ?? []).filter((timestamp) => timestamp > cutoff);

    if (active.length === 0) {
      this.failures.delete(key);
    } else {
      this.failures.set(key, active);
    }

    return active;
  }

  /**
   * Drops keys whose failure timestamps have all expired.
   *
   * @param current - Current epoch milliseconds.
   */
  private pruneExpiredKeys(current: number): void {
    if (this.failures.size <= this.maxEntries) {
      return;
    }

    for (const key of [...this.failures.keys()]) {
      this.prune(key, current);
    }
  }
}
