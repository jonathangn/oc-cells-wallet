export const DATA_ERROR_MESSAGE_KEYS = Object.freeze({
  'network-error': 'cw.errors.network-error',
  timeout: 'cw.errors.timeout',
  'client-error': 'cw.errors.client-error',
  'server-error': 'cw.errors.server-error',
});

/**
 * Typed failure raised by the data layer. Technical details stay in `cause` and
 * never reach the UI; pages translate `messageKey` instead.
 */
export class DataError extends Error {
  /**
   * @param {'network-error'|'timeout'|'client-error'|'server-error'} code
   * @param {{status?: number|null, cause?: unknown, messageKey?: string, serverCode?: string|null, details?: Record<string, unknown>|null}} [options]
   */
  constructor(
    code,
    { status = null, cause = null, messageKey, serverCode = null, details = null } = {},
  ) {
    const key = messageKey ?? DATA_ERROR_MESSAGE_KEYS[code] ?? 'cw.errors.server-error';
    super(key);
    this.name = 'DataError';
    this.code = code;
    this.status = status;
    this.messageKey = key;
    this.serverCode = serverCode;
    this.details = details;
    this.cause = cause;
  }

  /**
   * Maps an HTTP status to the matching error code and keeps the server payload.
   *
   * @param {number} status
   * @param {Record<string, unknown>|null} [details]
   * @returns {DataError}
   */
  static fromStatus(status, details = null) {
    const serverCode = typeof details?.code === 'string' ? details.code : null;
    if (status >= 500) {
      return new DataError('server-error', { status, serverCode, details });
    }
    if (status >= 400) {
      return new DataError('client-error', { status, serverCode, details });
    }
    return new DataError('server-error', { status, serverCode, details });
  }
}
