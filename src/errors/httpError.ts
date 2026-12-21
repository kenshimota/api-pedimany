/**
 * Error carrying a safe HTTP status, machine-readable code, client message
 * and optional safe response headers.
 */
export class HttpError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly headers?: Record<string, string>;

  /**
   * Creates an HTTP-aware domain error.
   *
   * @param status - HTTP status code between 400 and 599.
   * @param code - Machine-readable error code.
   * @param message - Safe client-facing error message.
   * @param headers - Optional safe response headers (for example Retry-After).
   */
  constructor(status: number, code: string, message: string, headers?: Record<string, string>) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.headers = headers;
  }
}
