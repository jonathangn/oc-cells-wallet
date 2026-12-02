export const AUTH_ERROR_CODES = Object.freeze([
  'invalid-document',
  'invalid-code',
  'too-many-attempts',
  'code-expired',
  'resend-too-soon',
  'unauthorized',
  'network-error',
  'timeout',
  'server-error',
]);

/**
 * Domain failure raised by the auth manager. Technical details stay out of the
 * UI; the login flow translates the code into a message.
 */
export class AuthError extends Error {
  /**
   * @param {string} code
   * @param {{attemptsLeft?: number, retryAfterSeconds?: number, cause?: unknown}} [details]
   */
  constructor(code, { attemptsLeft, retryAfterSeconds, cause = null } = {}) {
    super(code);
    this.name = 'AuthError';
    this.code = AUTH_ERROR_CODES.includes(code) ? code : 'server-error';
    this.attemptsLeft = attemptsLeft;
    this.retryAfterSeconds = retryAfterSeconds;
    this.cause = cause;
  }
}

/**
 * Converts an HTTP/data failure into an auth domain error.
 *
 * @param {unknown} error
 * @returns {AuthError}
 */
export function toAuthError(error) {
  const serverCode = error?.serverCode;
  const details = error?.details ?? {};
  if (serverCode && AUTH_ERROR_CODES.includes(serverCode)) {
    return new AuthError(serverCode, {
      attemptsLeft: Number(details.attemptsLeft ?? 0),
      retryAfterSeconds: Number(details.retryAfterSeconds ?? 0),
      cause: error,
    });
  }

  const code =
    error?.code === 'network-error' || error?.code === 'timeout' || error?.code === 'server-error'
      ? error.code
      : 'server-error';
  return new AuthError(code, { cause: error });
}
