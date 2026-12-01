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
   * @param {{status?: number|null, cause?: unknown, messageKey?: string}} [options]
   */
  constructor(code, { status = null, cause = null, messageKey } = {}) {
    const key = messageKey ?? DATA_ERROR_MESSAGE_KEYS[code] ?? 'cw.errors.server-error';
    super(key);
    this.name = 'DataError';
    this.code = code;
    this.status = status;
    this.messageKey = key;
    this.cause = cause;
  }

  /**
   * Maps an HTTP status to the matching error code.
   *
   * @param {number} status
   * @returns {DataError}
   */
  static fromStatus(status) {
    if (status >= 500) {
      return new DataError('server-error', { status });
    }
    if (status >= 400) {
      return new DataError('client-error', { status });
    }
    return new DataError('server-error', { status });
  }
}
