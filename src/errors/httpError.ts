/**
 * Error carrying a safe HTTP status, machine-readable code and client message.
 */
export class HttpError extends Error {
  public readonly status: number;
  public readonly code: string;

  /**
   * Creates an HTTP-aware domain error.
   *
   * @param status - HTTP status code between 400 and 599.
   * @param code - Machine-readable error code.
   * @param message - Safe client-facing error message.
   */
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}
