import { isValidDocument } from './login-validation.js';

/**
 * @typedef {'document'|'requesting'|'code'|'verifying'|'blocked'|'expired'|'error'|'success'} LoginPhase
 */

/**
 * Creates the pure login state machine. It never touches the DOM and never keeps
 * the OTP after a verification attempt.
 *
 * @param {{
 *   authManager: {
 *     requestOtp: (document: string) => Promise<{challengeId: string, maskedDestination: string, expiresInSeconds: number, resendAfterSeconds: number}>,
 *     verifyOtp: (challengeId: string, code: string) => Promise<{accessToken: string, expiresInSeconds: number, user: {id: string, name: string}}>,
 *     resendOtp: (challengeId: string) => Promise<{challengeId: string, maskedDestination: string, expiresInSeconds: number, resendAfterSeconds: number}>,
 *   },
 *   now?: () => number,
 *   onChange?: (state: ReturnType<ReturnType<typeof createLoginFlow>['getState']>) => void,
 *   onAuthenticated?: (session: {accessToken: string, expiresInSeconds: number, user: {id: string, name: string}}) => void,
 * }} options
 * @returns {object}
 */
export function createLoginFlow({
  authManager,
  now = () => Date.now(),
  onChange = () => {},
  onAuthenticated = () => {},
}) {
  const state = {
    phase: /** @type {LoginPhase} */ ('document'),
    document: '',
    challengeId: null,
    maskedDestination: '',
    expiresAt: null,
    resendAt: null,
    attemptsLeft: null,
    retryAt: null,
    expiredReason: null,
    error: null,
    lastAction: null,
  };

  function update(patch) {
    Object.assign(state, patch);
    onChange(getState());
  }

  function getState() {
    return { ...state };
  }

  function busy() {
    return state.phase === 'requesting' || state.phase === 'verifying';
  }

  /**
   * Sends the document and moves to the code phase.
   *
   * @param {string} [document]
   * @returns {Promise<void>}
   */
  async function submitDocument(document = state.document) {
    if (busy()) {
      return;
    }
    update({
      phase: 'requesting',
      document,
      error: null,
      expiredReason: null,
      lastAction: 'request',
    });

    try {
      const challenge = await authManager.requestOtp(document);
      update({
        phase: 'code',
        challengeId: challenge.challengeId,
        maskedDestination: challenge.maskedDestination,
        expiresAt: now() + challenge.expiresInSeconds * 1000,
        resendAt: now() + challenge.resendAfterSeconds * 1000,
        attemptsLeft: 3,
        retryAt: null,
        error: null,
        lastAction: null,
      });
    } catch (error) {
      update({
        phase: 'error',
        error: { code: error.code ?? 'server-error', action: 'request' },
      });
    }
  }

  /**
   * Verifies a complete code. Duplicate calls while verifying are ignored.
   *
   * @param {string} code
   * @returns {Promise<void>}
   */
  async function submitCode(code) {
    if (state.phase !== 'code' || busy() || !state.challengeId) {
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      return;
    }

    update({ phase: 'verifying', error: null, lastAction: 'verify' });

    try {
      const session = await authManager.verifyOtp(state.challengeId, code);
      update({ phase: 'success', challengeId: null, lastAction: null });
      onAuthenticated(session);
    } catch (error) {
      if (error.code === 'invalid-code') {
        update({
          phase: 'code',
          attemptsLeft: error.attemptsLeft ?? state.attemptsLeft,
          error: { code: 'invalid-code', attemptsLeft: error.attemptsLeft ?? state.attemptsLeft },
          lastAction: null,
        });
      } else if (error.code === 'too-many-attempts') {
        update({
          phase: 'blocked',
          retryAt: now() + (error.retryAfterSeconds ?? 0) * 1000,
          error: { code: 'too-many-attempts', retryAfterSeconds: error.retryAfterSeconds ?? 0 },
          lastAction: null,
        });
      } else if (error.code === 'code-expired') {
        update({
          phase: 'expired',
          expiredReason: 'code',
          error: null,
          lastAction: null,
        });
      } else {
        update({
          phase: 'error',
          error: { code: error.code ?? 'server-error', action: 'verify' },
        });
      }
    }
  }

  /**
   * Requests a new challenge for the current document.
   *
   * @returns {Promise<void>}
   */
  async function resend() {
    if (!state.challengeId || busy() || now() < (state.resendAt ?? 0)) {
      return;
    }
    update({ phase: 'requesting', error: null, lastAction: 'resend' });

    try {
      const challenge = await authManager.resendOtp(state.challengeId);
      update({
        phase: 'code',
        challengeId: challenge.challengeId,
        maskedDestination: challenge.maskedDestination,
        expiresAt: now() + challenge.expiresInSeconds * 1000,
        resendAt: now() + challenge.resendAfterSeconds * 1000,
        attemptsLeft: 3,
        retryAt: null,
        expiredReason: null,
        error: null,
        lastAction: null,
      });
    } catch (error) {
      if (error.code === 'resend-too-soon') {
        update({
          phase: state.expiredReason ? 'expired' : 'code',
          resendAt: now() + (error.retryAfterSeconds ?? 0) * 1000,
          error: null,
        });
      } else {
        update({
          phase: 'error',
          error: { code: error.code ?? 'server-error', action: 'resend' },
        });
      }
    }
  }

  /**
   * Repeats the failed action, keeping the document and challenge.
   *
   * @param {string} [code] Needed when the failed action was verify.
   * @returns {Promise<void>}
   */
  async function retry(code = '') {
    const action = state.lastAction ?? state.error?.action;
    if (action === 'verify') {
      await submitCode(code);
      return;
    }
    if (action === 'resend') {
      update({ error: null, phase: state.expiredReason ? 'expired' : 'code' });
      await resend();
      return;
    }
    await submitDocument(state.document);
  }

  /**
   * Returns to the document phase, keeping the value but discarding the challenge.
   *
   * @returns {void}
   */
  function backToDocument() {
    if (busy()) {
      return;
    }
    update({
      phase: 'document',
      challengeId: null,
      maskedDestination: '',
      expiresAt: null,
      resendAt: null,
      attemptsLeft: null,
      retryAt: null,
      expiredReason: null,
      error: null,
      lastAction: null,
    });
  }

  /**
   * Marks the code as expired when its countdown reaches zero.
   *
   * @returns {void}
   */
  function expireCode() {
    if (state.phase === 'code' && state.expiresAt && now() >= state.expiresAt) {
      update({ phase: 'expired', expiredReason: 'code', error: null });
    }
  }

  /**
   * Releases a block after its wait and offers a new code.
   *
   * @returns {void}
   */
  function releaseBlock() {
    if (state.phase === 'blocked' && state.retryAt && now() >= state.retryAt) {
      update({ phase: 'expired', expiredReason: 'blocked', error: null, retryAt: null });
    }
  }

  /**
   * Whether the resend wait has finished.
   *
   * @returns {boolean}
   */
  function canResend() {
    return now() >= (state.resendAt ?? 0);
  }

  /**
   * Validates the current document without calling the API.
   *
   * @returns {boolean}
   */
  function documentIsValid() {
    return isValidDocument(state.document);
  }

  /**
   * Updates the document while in the document phase.
   *
   * @param {string} document
   * @returns {void}
   */
  function setDocument(document) {
    update({ document });
  }

  return {
    getState,
    submitDocument,
    submitCode,
    resend,
    retry,
    backToDocument,
    expireCode,
    releaseBlock,
    canResend,
    documentIsValid,
    setDocument,
  };
}
