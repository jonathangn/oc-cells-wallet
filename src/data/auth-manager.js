import { toAuthError } from './auth-errors.js';
import { request } from './http-client.js';

/**
 * Normalizes the challenge payload shared by request and resend.
 *
 * @param {Record<string, unknown>|null} payload
 * @returns {{challengeId: string, maskedDestination: string, expiresInSeconds: number, resendAfterSeconds: number}}
 */
function challengeFrom(payload) {
  return {
    challengeId: String(payload?.challengeId ?? ''),
    maskedDestination: String(payload?.maskedDestination ?? ''),
    expiresInSeconds: Number(payload?.expiresInSeconds ?? 0),
    resendAfterSeconds: Number(payload?.resendAfterSeconds ?? 0),
  };
}

/**
 * Authentication calls used by the login flow.
 */
export const authManager = {
  /**
   * Requests an OTP challenge for a document.
   *
   * @param {string} document
   * @returns {Promise<{challengeId: string, maskedDestination: string, expiresInSeconds: number, resendAfterSeconds: number}>}
   */
  async requestOtp(document) {
    try {
      return challengeFrom(
        await request('auth/otp/request', { method: 'POST', body: { document } }),
      );
    } catch (error) {
      throw toAuthError(error);
    }
  },

  /**
   * Verifies a code and returns the session data.
   *
   * @param {string} challengeId
   * @param {string} code
   * @returns {Promise<{accessToken: string, expiresInSeconds: number, user: {id: string, name: string}}>}
   */
  async verifyOtp(challengeId, code) {
    try {
      const payload = await request('auth/otp/verify', {
        method: 'POST',
        body: { challengeId, code },
      });
      return {
        accessToken: String(payload?.accessToken ?? ''),
        expiresInSeconds: Number(payload?.expiresInSeconds ?? 0),
        user: {
          id: String(payload?.user?.id ?? ''),
          name: String(payload?.user?.name ?? ''),
        },
      };
    } catch (error) {
      throw toAuthError(error);
    }
  },

  /**
   * Requests a new challenge, invalidating the previous one.
   *
   * @param {string} challengeId
   * @returns {Promise<{challengeId: string, maskedDestination: string, expiresInSeconds: number, resendAfterSeconds: number}>}
   */
  async resendOtp(challengeId) {
    try {
      return challengeFrom(
        await request('auth/otp/resend', { method: 'POST', body: { challengeId } }),
      );
    } catch (error) {
      throw toAuthError(error);
    }
  },

  /**
   * Best-effort server logout. Local session cleanup never depends on this call.
   *
   * @returns {Promise<void>}
   */
  async logout() {
    try {
      await request('auth/logout', { method: 'POST' });
    } catch {
      // The session is already closed locally.
    }
  },
};
