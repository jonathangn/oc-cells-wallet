// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { resetAuthState, setAuthClock } from './auth-store.js';
import { resetScenario, setLatencyOverride, setScenario } from './scenarios.js';
import { server } from './node.js';

const BASE = 'http://localhost/api/v1/auth';
let currentTime = 1_000_000;

/**
 * @param {string} path
 * @param {unknown} body
 * @param {string} [token]
 * @returns {Promise<Response>}
 */
function post(path, body, token) {
  return fetch(`${BASE}/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

/**
 * @param {string} [token]
 * @returns {Promise<Response>}
 */
function getMe(token) {
  return fetch(`${BASE}/me`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

/**
 * Requests a code for the demo document.
 *
 * @returns {Promise<Record<string, unknown>>}
 */
async function requestDemoChallenge() {
  const response = await post('otp/request', { document: '1000000001' });
  expect(response.status).toBe(200);
  return response.json();
}

describe('simulated auth API', () => {
  beforeAll(() => {
    server.listen({ onUnhandledRequest: 'error' });
  });

  afterAll(() => {
    server.close();
  });

  beforeEach(() => {
    resetScenario();
    setLatencyOverride(0);
    setScenario('default');
    resetAuthState();
    currentTime = 1_000_000;
    setAuthClock(() => currentTime);
  });

  it('requests a code for the demo user with a masked destination', async () => {
    const payload = await requestDemoChallenge();

    expect(payload.challengeId).toBeTruthy();
    expect(payload.maskedDestination).toBe('+57 ••• ••• 1234');
    expect(payload.expiresInSeconds).toBe(120);
    expect(payload.resendAfterSeconds).toBe(30);
  });

  it('rejects a malformed document with invalid-document', async () => {
    const response = await post('otp/request', { document: '12ab' });
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ code: 'invalid-document' });
  });

  it('does not enumerate unknown documents', async () => {
    const unknown = await post('otp/request', { document: '9999999999' });
    expect(unknown.status).toBe(200);
    const payload = await unknown.json();

    expect(payload).toEqual(
      expect.objectContaining({
        challengeId: expect.any(String),
        maskedDestination: expect.any(String),
        expiresInSeconds: 120,
        resendAfterSeconds: 30,
      }),
    );

    const verify = await post('otp/verify', {
      challengeId: payload.challengeId,
      code: '123456',
    });
    expect(verify.status).toBe(401);
    await expect(verify.json()).resolves.toMatchObject({ code: 'invalid-code' });
  });

  it('verifies the demo code and issues a token and user', async () => {
    const challenge = await requestDemoChallenge();
    const response = await post('otp/verify', {
      challengeId: challenge.challengeId,
      code: '123456',
    });

    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.accessToken).toMatch(/^mock\.p-001\./);
    expect(payload.expiresInSeconds).toBe(900);
    expect(payload.user).toEqual({ id: 'p-001', name: 'Ana Pérez' });
  });

  it('counts failures and blocks after the third attempt', async () => {
    const challenge = await requestDemoChallenge();
    const verify = (code) => post('otp/verify', { challengeId: challenge.challengeId, code });

    const first = await verify('000000');
    expect(first.status).toBe(401);
    await expect(first.json()).resolves.toEqual({ code: 'invalid-code', attemptsLeft: 2 });

    const second = await verify('000001');
    expect(second.status).toBe(401);
    await expect(second.json()).resolves.toEqual({ code: 'invalid-code', attemptsLeft: 1 });

    const third = await verify('000002');
    expect(third.status).toBe(429);
    await expect(third.json()).resolves.toEqual({
      code: 'too-many-attempts',
      retryAfterSeconds: 300,
    });

    const blocked = await verify('123456');
    expect(blocked.status).toBe(429);
    await expect(blocked.json()).resolves.toMatchObject({ code: 'too-many-attempts' });
  });

  it('expires a code and rejects the correct value', async () => {
    const challenge = await requestDemoChallenge();
    currentTime += 121_000;

    const response = await post('otp/verify', {
      challengeId: challenge.challengeId,
      code: '123456',
    });

    expect(response.status).toBe(410);
    await expect(response.json()).resolves.toEqual({ code: 'code-expired' });
  });

  it('rejects a resend before the wait and then issues a new challenge', async () => {
    const challenge = await requestDemoChallenge();
    currentTime += 5_000;

    const early = await post('otp/resend', { challengeId: challenge.challengeId });
    expect(early.status).toBe(429);
    await expect(early.json()).resolves.toEqual({
      code: 'resend-too-soon',
      retryAfterSeconds: 25,
    });

    currentTime += 25_000;
    const allowed = await post('otp/resend', { challengeId: challenge.challengeId });
    expect(allowed.status).toBe(200);
    const next = await allowed.json();
    expect(next.challengeId).not.toBe(challenge.challengeId);

    const old = await post('otp/verify', {
      challengeId: challenge.challengeId,
      code: '123456',
    });
    expect(old.status).toBe(401);
  });

  it('invalidates the token on logout and protects resources', async () => {
    const challenge = await requestDemoChallenge();
    const verified = await post('otp/verify', {
      challengeId: challenge.challengeId,
      code: '123456',
    });
    const { accessToken } = await verified.json();

    await expect(getMe(accessToken).then((response) => response.status)).resolves.toBe(200);

    const logout = await post('logout', {}, accessToken);
    expect(logout.status).toBe(204);

    const afterLogout = await getMe(accessToken);
    expect(afterLogout.status).toBe(401);
    await expect(afterLogout.json()).resolves.toEqual({ code: 'unauthorized' });

    const withoutToken = await getMe();
    expect(withoutToken.status).toBe(401);
  });

  it('uses the fast-timers scenario', async () => {
    setScenario('fast-timers');
    const challenge = await requestDemoChallenge();

    expect(challenge.expiresInSeconds).toBe(3);
    expect(challenge.resendAfterSeconds).toBe(2);

    currentTime += 3_001;
    const response = await post('otp/verify', {
      challengeId: challenge.challengeId,
      code: '123456',
    });
    expect(response.status).toBe(410);
  });

  it('returns 500 for every auth request in the server-error scenario', async () => {
    setScenario('server-error');

    const request = await post('otp/request', { document: '1000000001' });
    expect(request.status).toBe(500);
    await expect(request.json()).resolves.toEqual({ code: 'server-error' });

    const verify = await post('otp/verify', { challengeId: 'otp-1', code: '123456' });
    expect(verify.status).toBe(500);

    const me = await getMe();
    expect(me.status).toBe(500);
  });
});
