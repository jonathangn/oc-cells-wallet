import {
  challengePayload,
  createChallenge,
  discardChallenge,
  getChallenge,
  issueToken,
  now,
  revokeToken,
  userFromToken,
} from '../auth-store.js';
import { delay, getAuthTiming, getLatency, getScenario } from '../scenarios.js';

/**
 * @param {number} status
 * @param {string} code
 * @param {Record<string, unknown>} [extra]
 * @returns {Response}
 */
function errorResponse(status, code, extra = {}) {
  return Response.json({ code, ...extra }, { status });
}

/**
 * Applies latency and the shared server-error scenario.
 *
 * @returns {Promise<Response|null>}
 */
async function beforeRequest() {
  const scenario = getScenario();
  await delay(getLatency(scenario));
  if (scenario === 'server-error') {
    return errorResponse(500, 'server-error');
  }
  return null;
}

/**
 * Reads a JSON body without throwing on malformed input.
 *
 * @param {Request} request
 * @returns {Promise<Record<string, unknown>>}
 */
async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

/**
 * Extracts the bearer token from the authorization header.
 *
 * @param {Request} request
 * @returns {string|null}
 */
export function bearerToken(request) {
  const header = request.headers.get('authorization') ?? '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

/**
 * Returns the authenticated user for a request, or null.
 *
 * @param {Request} request
 * @returns {{id: string, name: string}|null}
 */
export function authenticatedUser(request) {
  return userFromToken(bearerToken(request));
}

/**
 * Standard response for a missing or invalid token.
 *
 * @returns {Response}
 */
export function unauthorizedResponse() {
  return errorResponse(401, 'unauthorized');
}

/**
 * POST /api/v1/auth/otp/request
 *
 * @param {{request: Request}} info
 * @returns {Promise<Response>}
 */
export async function requestOtpResolver({ request }) {
  const failed = await beforeRequest();
  if (failed) {
    return failed;
  }

  const body = await readBody(request);
  const document = String(body.document ?? '');

  if (!/^\d{10}$/.test(document)) {
    return errorResponse(400, 'invalid-document');
  }

  const timing = getAuthTiming();
  const challenge = createChallenge({ document, timing });
  return Response.json(challengePayload(challenge));
}

/**
 * POST /api/v1/auth/otp/verify
 *
 * @param {{request: Request}} info
 * @returns {Promise<Response>}
 */
export async function verifyOtpResolver({ request }) {
  const failed = await beforeRequest();
  if (failed) {
    return failed;
  }

  const body = await readBody(request);
  const challenge = getChallenge(String(body.challengeId ?? ''));
  if (!challenge) {
    return errorResponse(401, 'invalid-code');
  }

  const current = now();
  if (challenge.blockedUntil && current < challenge.blockedUntil) {
    return errorResponse(429, 'too-many-attempts', {
      retryAfterSeconds: Math.ceil((challenge.blockedUntil - current) / 1000),
    });
  }

  if (current >= challenge.expiresAt) {
    return errorResponse(410, 'code-expired');
  }

  const code = String(body.code ?? '');
  const valid = !challenge.decoy && code === challenge.code;

  if (!valid) {
    challenge.attemptsLeft -= 1;
    if (challenge.attemptsLeft <= 0) {
      challenge.blockedUntil = current + challenge.lockSeconds * 1000;
      return errorResponse(429, 'too-many-attempts', {
        retryAfterSeconds: challenge.lockSeconds,
      });
    }
    return errorResponse(401, 'invalid-code', { attemptsLeft: challenge.attemptsLeft });
  }

  discardChallenge(challenge.id);
  const timing = getAuthTiming();
  return Response.json({
    accessToken: issueToken(challenge.user, timing.sessionSeconds),
    expiresInSeconds: timing.sessionSeconds,
    user: { id: challenge.user.id, name: challenge.user.name },
  });
}

/**
 * POST /api/v1/auth/otp/resend
 *
 * @param {{request: Request}} info
 * @returns {Promise<Response>}
 */
export async function resendOtpResolver({ request }) {
  const failed = await beforeRequest();
  if (failed) {
    return failed;
  }

  const body = await readBody(request);
  const challenge = getChallenge(String(body.challengeId ?? ''));
  if (!challenge) {
    return errorResponse(401, 'invalid-code');
  }

  const current = now();
  if (current < challenge.resendAvailableAt) {
    return errorResponse(429, 'resend-too-soon', {
      retryAfterSeconds: Math.ceil((challenge.resendAvailableAt - current) / 1000),
    });
  }

  const next = createChallenge({
    document: challenge.document,
    timing: getAuthTiming(),
  });
  discardChallenge(challenge.id);
  return Response.json(challengePayload(next));
}

/**
 * POST /api/v1/auth/logout
 *
 * @param {{request: Request}} info
 * @returns {Promise<Response>}
 */
export async function logoutResolver({ request }) {
  const failed = await beforeRequest();
  if (failed) {
    return failed;
  }

  revokeToken(bearerToken(request));
  return new Response(null, { status: 204 });
}

/**
 * GET /api/v1/auth/me (protected resource used to verify tokens)
 *
 * @param {{request: Request}} info
 * @returns {Promise<Response>}
 */
export async function meResolver({ request }) {
  const failed = await beforeRequest();
  if (failed) {
    return failed;
  }

  const user = authenticatedUser(request);
  if (!user) {
    return unauthorizedResponse();
  }
  return Response.json({ user: { id: user.id, name: user.name } });
}
