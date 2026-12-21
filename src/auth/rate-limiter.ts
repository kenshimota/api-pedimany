const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_MAX_ENTRIES = 10_000;

export interface RateLimitStatus {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface AttemptRateLimiter {
  /**
   * Inspects whether a key is currently blocked without consuming an attempt.
   *
   * @param key - Rate-limit key.
   * @returns Whether the attempt is allowed and retry delay when blocked.
   */
  check(key: string): RateLimitStatus;

  /**
   * Atomically reserves an attempt for the key when under the limit.
   *
   * Implementations must perform the check and timestamp insertion without
   * awaiting so concurrent requests cannot bypass the limit.
   *
   * @param key - Rate-limit key.
   * @returns Whether the attempt was reserved and retry delay when blocked.
   */
  reserve(key: string): RateLimitStatus;

  /**
   * Clears recorded attempts for a key.
   *
   * @param key - Rate-limit key.
   */
  reset(key: string): void;
}

export interface InMemoryRateLimiterOptions {
  maxAttempts?: number;
  windowMs?: number;
  maxEntries?: number;
  now?: () => number;
}

export const DEFAULT_LOGIN_IP_LIMIT = {
  maxAttempts: 20,
  windowMs: DEFAULT_WINDOW_MS,
} as const;

export const DEFAULT_LOGIN_ACCOUNT_LIMIT = {
  maxAttempts: 5,
  windowMs: DEFAULT_WINDOW_MS,
} as const;

export const DEFAULT_REGISTRATION_IP_LIMIT = {
  maxAttempts: 10,
  windowMs: DEFAULT_WINDOW_MS,
} as const;

/**
 * In-memory fixed-window attempt rate limiter.
 *
 * State lives in this process only, so multiple API instances or replicas do
 * not share counters; deployments with more than one instance must put a
 * shared limiter (for example Redis) or sticky routing in front. Keys are
 * bounded and expired attempts are pruned to avoid unbounded memory growth.
 */
export class InMemoryAttemptRateLimiter implements AttemptRateLimiter {
  private readonly attempts = new Map<string, number[]>();
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly maxEntries: number;
  private readonly now: () => number;

  /**
   * Creates an in-memory attempt rate limiter.
   *
   * @param options - Attempt limit, window, entry cap and clock.
   */
  public constructor(options: InMemoryRateLimiterOptions = {}) {
    this.maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
    this.windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
    this.maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
    this.now = options.now ?? Date.now;
  }

  /**
   * Checks whether a key is blocked within the current window.
   *
   * @param key - Rate-limit key.
   * @returns Allowed flag and retry-after seconds when blocked.
   */
  public check(key: string): RateLimitStatus {
    const current = this.now();
    const active = this.prune(key, current);
    return this.buildStatus(active, current);
  }

  /**
   * Atomically reserves an attempt if the key is under its limit.
   *
   * @param key - Rate-limit key.
   * @returns Allowed flag and retry-after seconds when blocked.
   */
  public reserve(key: string): RateLimitStatus {
    const current = this.now();
    const active = this.prune(key, current);

    if (active.length >= this.maxAttempts) {
      return this.buildStatus(active, current);
    }

    active.push(current);
    this.attempts.set(key, active);
    this.pruneExpiredKeys(current);
    this.enforceMaxEntries();
    return { allowed: true, retryAfterSeconds: 0 };
  }

  /**
   * Removes all recorded attempts for a key.
   *
   * @param key - Rate-limit key.
   */
  public reset(key: string): void {
    this.attempts.delete(key);
  }

  /**
   * Builds a rate-limit status from active attempt timestamps.
   *
   * @param active - Active attempt timestamps for the key.
   * @param current - Current epoch milliseconds.
   * @returns Allowed flag and retry-after seconds.
   */
  private buildStatus(active: readonly number[], current: number): RateLimitStatus {
    if (active.length < this.maxAttempts) {
      return { allowed: true, retryAfterSeconds: 0 };
    }

    const oldest = active[0] ?? current;
    const retryMs = Math.max(0, oldest + this.windowMs - current);
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(retryMs / 1000)) };
  }

  /**
   * Returns active attempt timestamps for a key, removing expired entries.
   *
   * @param key - Rate-limit key.
   * @param current - Current epoch milliseconds.
   * @returns Active attempt timestamps.
   */
  private prune(key: string, current: number): number[] {
    const cutoff = current - this.windowMs;
    const active = (this.attempts.get(key) ?? []).filter((timestamp) => timestamp > cutoff);

    if (active.length === 0) {
      this.attempts.delete(key);
    } else {
      this.attempts.set(key, active);
    }

    return active;
  }

  /**
   * Drops keys whose attempts have all expired when the map is full.
   *
   * @param current - Current epoch milliseconds.
   */
  private pruneExpiredKeys(current: number): void {
    if (this.attempts.size <= this.maxEntries) {
      return;
    }

    for (const key of [...this.attempts.keys()]) {
      this.prune(key, current);
    }
  }

  /**
   * Evicts oldest keys until the entry map respects its configured cap.
   */
  private enforceMaxEntries(): void {
    while (this.attempts.size > this.maxEntries) {
      const oldestKey = this.attempts.keys().next().value;
      if (oldestKey === undefined) {
        return;
      }
      this.attempts.delete(oldestKey);
    }
  }
}
