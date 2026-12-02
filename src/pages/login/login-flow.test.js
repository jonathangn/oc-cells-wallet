import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthError } from '../../data/auth-errors.js';
import { createLoginFlow } from './login-flow.js';

function challenge(overrides = {}) {
  return {
    challengeId: 'otp-1',
    maskedDestination: '+57 ••• ••• 1234',
    expiresInSeconds: 120,
    resendAfterSeconds: 30,
    ...overrides,
  };
}

function authManager(overrides = {}) {
  return {
    requestOtp: vi.fn(async () => challenge()),
    verifyOtp: vi.fn(async () => ({
      accessToken: 'mock-token',
      expiresInSeconds: 900,
      user: { id: 'p-001', name: 'Ana Pérez' },
    })),
    resendOtp: vi.fn(async () => challenge({ challengeId: 'otp-2', resendAfterSeconds: 30 })),
    ...overrides,
  };
}

describe('login flow', () => {
  let now;
  let current;

  beforeEach(() => {
    current = 1_000_000;
    now = () => current;
  });

  it('moves from document to requesting to code', async () => {
    const auth = authManager();
    const phases = [];
    const flow = createLoginFlow({
      authManager: auth,
      now,
      onChange: (state) => phases.push(state.phase),
    });

    await flow.submitDocument('1000000001');

    expect(phases).toEqual(['requesting', 'code']);
    expect(auth.requestOtp).toHaveBeenCalledWith('1000000001');
    expect(flow.getState()).toMatchObject({
      phase: 'code',
      challengeId: 'otp-1',
      maskedDestination: '+57 ••• ••• 1234',
      expiresAt: current + 120_000,
      resendAt: current + 30_000,
      attemptsLeft: 3,
    });
  });

  it('reports attempts, blocks after three failures and releases the block', async () => {
    const auth = authManager();
    auth.verifyOtp = vi
      .fn()
      .mockRejectedValueOnce(new AuthError('invalid-code', { attemptsLeft: 2 }))
      .mockRejectedValueOnce(new AuthError('invalid-code', { attemptsLeft: 1 }))
      .mockRejectedValueOnce(new AuthError('too-many-attempts', { retryAfterSeconds: 300 }));

    const flow = createLoginFlow({ authManager: auth, now });
    await flow.submitDocument('1000000001');

    await flow.submitCode('000000');
    expect(flow.getState()).toMatchObject({
      phase: 'code',
      attemptsLeft: 2,
      error: { code: 'invalid-code', attemptsLeft: 2 },
    });

    await flow.submitCode('000001');
    expect(flow.getState()).toMatchObject({ phase: 'code', attemptsLeft: 1 });

    await flow.submitCode('000002');
    expect(flow.getState()).toMatchObject({
      phase: 'blocked',
      retryAt: current + 300_000,
    });

    current += 300_000;
    flow.releaseBlock();
    expect(flow.getState()).toMatchObject({ phase: 'expired', expiredReason: 'blocked' });
  });

  it('expires the code and asks for a new one without losing the document', async () => {
    const auth = authManager();
    const flow = createLoginFlow({ authManager: auth, now });
    await flow.submitDocument('1000000001');

    current += 120_001;
    flow.expireCode();
    expect(flow.getState()).toMatchObject({
      phase: 'expired',
      expiredReason: 'code',
      document: '1000000001',
    });

    const next = await flow.resend();
    void next;
    expect(auth.resendOtp).toHaveBeenCalledWith('otp-1');
    expect(flow.getState()).toMatchObject({
      phase: 'code',
      challengeId: 'otp-2',
      attemptsLeft: 3,
    });
  });

  it('retries a failed request with the same document', async () => {
    const auth = authManager();
    auth.requestOtp = vi
      .fn()
      .mockRejectedValueOnce(new AuthError('network-error'))
      .mockResolvedValueOnce(challenge());

    const flow = createLoginFlow({ authManager: auth, now });
    await flow.submitDocument('1000000001');

    expect(flow.getState()).toMatchObject({
      phase: 'error',
      document: '1000000001',
      error: { code: 'network-error', action: 'request' },
    });

    await flow.retry();
    expect(flow.getState().phase).toBe('code');
    expect(auth.requestOtp).toHaveBeenCalledTimes(2);
  });

  it('verifies a pasted code once even when the input fires twice', async () => {
    let resolveVerify;
    const auth = authManager();
    auth.verifyOtp = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveVerify = resolve;
        }),
    );
    const flow = createLoginFlow({ authManager: auth, now });
    await flow.submitDocument('1000000001');

    const first = flow.submitCode('123456');
    const repeated = flow.submitCode('123456');
    expect(auth.verifyOtp).toHaveBeenCalledOnce();

    resolveVerify({
      accessToken: 'mock-token',
      expiresInSeconds: 900,
      user: { id: 'p-001', name: 'Ana Pérez' },
    });
    await Promise.all([first, repeated]);
    expect(auth.verifyOtp).toHaveBeenCalledOnce();
  });

  it('verifies only once while a verification is in flight', async () => {
    let resolveVerify;
    const auth = authManager();
    auth.verifyOtp = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveVerify = resolve;
        }),
    );
    const onAuthenticated = vi.fn();
    const flow = createLoginFlow({ authManager: auth, now, onAuthenticated });
    await flow.submitDocument('1000000001');

    const first = flow.submitCode('123456');
    const second = flow.submitCode('123456');
    expect(auth.verifyOtp).toHaveBeenCalledOnce();
    expect(flow.getState().phase).toBe('verifying');

    resolveVerify({
      accessToken: 'mock-token',
      expiresInSeconds: 900,
      user: { id: 'p-001', name: 'Ana Pérez' },
    });
    await Promise.all([first, second]);

    expect(flow.getState().phase).toBe('success');
    expect(onAuthenticated).toHaveBeenCalledWith({
      accessToken: 'mock-token',
      expiresInSeconds: 900,
      user: { id: 'p-001', name: 'Ana Pérez' },
    });
  });

  it('maps an expired code response', async () => {
    const auth = authManager();
    auth.verifyOtp = vi.fn().mockRejectedValue(new AuthError('code-expired'));
    const flow = createLoginFlow({ authManager: auth, now });
    await flow.submitDocument('1000000001');

    await flow.submitCode('123456');
    expect(flow.getState()).toMatchObject({ phase: 'expired', expiredReason: 'code' });
  });

  it('returns to the document phase keeping the value and discarding the challenge', async () => {
    const flow = createLoginFlow({ authManager: authManager(), now });
    await flow.submitDocument('1000000001');

    flow.backToDocument();

    expect(flow.getState()).toMatchObject({
      phase: 'document',
      document: '1000000001',
      challengeId: null,
      maskedDestination: '',
    });
  });

  it('enforces the resend wait', async () => {
    const auth = authManager();
    const flow = createLoginFlow({ authManager: auth, now });
    await flow.submitDocument('1000000001');

    expect(flow.canResend()).toBe(false);
    await flow.resend();
    expect(auth.resendOtp).not.toHaveBeenCalled();

    current += 30_000;
    expect(flow.canResend()).toBe(true);
    await flow.resend();
    expect(auth.resendOtp).toHaveBeenCalledOnce();
    expect(flow.getState()).toMatchObject({
      phase: 'code',
      challengeId: 'otp-2',
      resendAt: current + 30_000,
    });
  });
});
