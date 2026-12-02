// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetAuthState, setAuthClock } from '../mocks/auth-store.js';
import { server } from '../mocks/node.js';
import { resetScenario, setLatencyOverride, setScenario } from '../mocks/scenarios.js';
import { authManager } from './auth-manager.js';
import { AuthError, toAuthError } from './auth-errors.js';
import { DataError } from './errors.js';
import { resetAuthHooks, setAuthHooks } from './http-client.js';

let currentTime = 1_000_000;

describe('auth manager', () => {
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
    resetAuthHooks();
    currentTime = 1_000_000;
    setAuthClock(() => currentTime);
  });

  it('requests a challenge for the demo document', async () => {
    const challenge = await authManager.requestOtp('1000000001');

    expect(challenge).toEqual({
      challengeId: expect.any(String),
      maskedDestination: '+57 ••• ••• 1234',
      expiresInSeconds: 120,
      resendAfterSeconds: 30,
    });
  });

  it('maps an invalid document', async () => {
    await expect(authManager.requestOtp('12ab')).rejects.toMatchObject({
      name: 'AuthError',
      code: 'invalid-document',
    });
  });

  it('verifies the demo code and returns the session data', async () => {
    const challenge = await authManager.requestOtp('1000000001');
    const session = await authManager.verifyOtp(challenge.challengeId, '123456');

    expect(session.accessToken).toMatch(/^mock\.p-001\./);
    expect(session.expiresInSeconds).toBe(900);
    expect(session.user).toEqual({ id: 'p-001', name: 'Ana Pérez' });
  });

  it('maps invalid codes with the attempts left and blocks after three failures', async () => {
    const challenge = await authManager.requestOtp('1000000001');

    await expect(authManager.verifyOtp(challenge.challengeId, '000000')).rejects.toMatchObject({
      code: 'invalid-code',
      attemptsLeft: 2,
    });
    await expect(authManager.verifyOtp(challenge.challengeId, '000001')).rejects.toMatchObject({
      code: 'invalid-code',
      attemptsLeft: 1,
    });
    await expect(authManager.verifyOtp(challenge.challengeId, '000002')).rejects.toMatchObject({
      code: 'too-many-attempts',
      retryAfterSeconds: 300,
    });
  });

  it('maps an expired code', async () => {
    const challenge = await authManager.requestOtp('1000000001');
    currentTime += 121_000;

    await expect(authManager.verifyOtp(challenge.challengeId, '123456')).rejects.toMatchObject({
      code: 'code-expired',
    });
  });

  it('maps the resend wait and accepts a later resend', async () => {
    const challenge = await authManager.requestOtp('1000000001');
    currentTime += 5_000;

    await expect(authManager.resendOtp(challenge.challengeId)).rejects.toMatchObject({
      code: 'resend-too-soon',
      retryAfterSeconds: 25,
    });

    currentTime += 25_000;
    const next = await authManager.resendOtp(challenge.challengeId);
    expect(next.challengeId).not.toBe(challenge.challengeId);
  });

  it('maps server failures', async () => {
    setScenario('server-error');
    await expect(authManager.requestOtp('1000000001')).rejects.toMatchObject({
      code: 'server-error',
    });
  });

  it('maps network failures, timeouts and unauthorized responses', () => {
    expect(toAuthError(new DataError('network-error'))).toMatchObject({
      name: 'AuthError',
      code: 'network-error',
    });
    expect(toAuthError(new DataError('timeout'))).toMatchObject({ code: 'timeout' });
    expect(
      toAuthError(
        new DataError('client-error', {
          status: 401,
          serverCode: 'unauthorized',
          details: { code: 'unauthorized' },
        }),
      ),
    ).toMatchObject({ code: 'unauthorized' });
  });

  it('keeps local logout working when the call fails', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('offline');
    });
    vi.stubGlobal('fetch', fetchImpl);

    await expect(authManager.logout()).resolves.toBeUndefined();
    vi.unstubAllGlobals();
  });

  it('sends the bearer token when one is installed', async () => {
    setAuthHooks({ getToken: () => 'mock.p-001.1.1' });
    const fetchImpl = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchImpl);

    await authManager.logout();

    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('Bearer mock.p-001.1.1');
    vi.unstubAllGlobals();
  });

  it('exposes a typed AuthError', () => {
    const error = new AuthError('invalid-code', { attemptsLeft: 2 });
    expect(error.code).toBe('invalid-code');
    expect(error.attemptsLeft).toBe(2);
  });
});
