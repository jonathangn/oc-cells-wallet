import { DEMO_OTP, findUserByDocument, maskDestination, USERS } from './fixtures/users.js';

export const MAX_OTP_ATTEMPTS = 3;
export const UNKNOWN_DESTINATION = '+57 ••• ••• 0000';

/** @type {Map<string, object>} */
const challenges = new Map();
/** @type {Set<string>} */
const revokedTokens = new Set();

let sequence = 0;
let tokenSequence = 0;
/** @type {() => number} */
let clock = () => Date.now();

/**
 * Returns the simulator clock.
 *
 * @returns {number}
 */
export function now() {
  return clock();
}

/**
 * Replaces the clock; tests use it to expire codes without waiting.
 *
 * @param {() => number} next
 * @returns {void}
 */
export function setAuthClock(next) {
  clock = next;
}

/**
 * Restores the real clock.
 *
 * @returns {void}
 */
export function resetAuthClock() {
  clock = () => Date.now();
}

/**
 * Clears challenges, revoked tokens and the clock. Tests call it between cases.
 *
 * @returns {void}
 */
export function resetAuthState() {
  challenges.clear();
  revokedTokens.clear();
  sequence = 0;
  tokenSequence = 0;
  resetAuthClock();
}

/**
 * Creates a challenge for a document. Unknown documents get a decoy challenge
 * with the same shape so the endpoint does not reveal whether the person exists.
 *
 * @param {{document: string, timing: {otpExpiresInSeconds: number, resendAfterSeconds: number, lockSeconds: number}}} options
 * @returns {object}
 */
export function createChallenge({ document, timing }) {
  const user = findUserByDocument(document);
  const createdAt = now();
  const challenge = {
    id: `otp-${++sequence}`,
    document,
    user,
    decoy: !user,
    maskedDestination: user ? maskDestination(user.phone) : UNKNOWN_DESTINATION,
    expiresAt: createdAt + timing.otpExpiresInSeconds * 1000,
    resendAvailableAt: createdAt + timing.resendAfterSeconds * 1000,
    expiresInSeconds: timing.otpExpiresInSeconds,
    resendAfterSeconds: timing.resendAfterSeconds,
    lockSeconds: timing.lockSeconds,
    attemptsLeft: MAX_OTP_ATTEMPTS,
    blockedUntil: null,
    code: DEMO_OTP,
  };
  challenges.set(challenge.id, challenge);
  return challenge;
}

/**
 * Returns a challenge by id.
 *
 * @param {string} id
 * @returns {object|undefined}
 */
export function getChallenge(id) {
  return challenges.get(id);
}

/**
 * Removes a challenge so it can no longer be used.
 *
 * @param {string} id
 * @returns {void}
 */
export function discardChallenge(id) {
  challenges.delete(id);
}

/**
 * Public challenge payload returned by request and resend.
 *
 * @param {object} challenge
 * @returns {object}
 */
export function challengePayload(challenge) {
  return {
    challengeId: challenge.id,
    maskedDestination: challenge.maskedDestination,
    expiresInSeconds: challenge.expiresInSeconds,
    resendAfterSeconds: challenge.resendAfterSeconds,
  };
}

/**
 * Issues a fictional opaque token with its expiry embedded, so a restored
 * session keeps working across mock reloads without a server-side token table.
 *
 * @param {{id: string}} user
 * @param {number} sessionSeconds
 * @returns {string}
 */
export function issueToken(user, sessionSeconds) {
  const expiresAt = now() + sessionSeconds * 1000;
  return `mock.${user.id}.${expiresAt}.${++tokenSequence}`;
}

/**
 * Parses a token and returns its user, or null when it is invalid.
 *
 * @param {string|null|undefined} token
 * @returns {{id: string, name: string}|null}
 */
export function userFromToken(token) {
  if (!token || revokedTokens.has(token)) {
    return null;
  }
  const [prefix, userId, expiresAt] = String(token).split('.');
  if (prefix !== 'mock' || !userId || !expiresAt) {
    return null;
  }
  if (Number(expiresAt) <= now()) {
    return null;
  }
  return USERS.find((user) => user.id === userId) ?? null;
}

/**
 * Invalidates a token for the current simulator session.
 *
 * @param {string} token
 * @returns {void}
 */
export function revokeToken(token) {
  if (token) {
    revokedTokens.add(token);
  }
}
