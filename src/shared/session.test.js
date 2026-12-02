import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registerClearable, resetRegistry } from './registry.js';
import {
  end,
  getAccessToken,
  getState,
  isValid,
  onEnd,
  resetSession,
  restore,
  SESSION_KEY,
  start,
  subscribe,
} from './session.js';
import { clearSessionMemory, getSessionItem } from './storage.js';

const USER = { id: 'p-001', name: 'Ana Pérez' };

describe('session', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-01T12:00:00Z'));
    sessionStorage.clear();
    clearSessionMemory();
    resetSession();
    resetRegistry();
  });

  afterEach(() => {
    resetSession();
    resetRegistry();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('starts a session, persists it for the tab and never stores the OTP', () => {
    const state = start({ user: USER, accessToken: 'mock-token', expiresInSeconds: 900 });

    expect(state).toEqual({
      authenticated: true,
      user: USER,
      expiresAt: Date.now() + 900_000,
    });
    expect(getAccessToken()).toBe('mock-token');

    const stored = sessionStorage.getItem(SESSION_KEY);
    expect(stored).toContain('Ana Pérez');
    expect(stored).toContain('expiresAt');
    expect(stored).not.toContain('123456');
    expect(stored).not.toContain('code');
  });

  it('restores a session after a reload', () => {
    start({ user: USER, accessToken: 'mock-token', expiresInSeconds: 900 });
    resetSession({ clearStorage: false });

    expect(restore()).toBe(true);
    expect(getState().authenticated).toBe(true);
    expect(getState().user).toEqual(USER);
  });

  it('keeps the session in memory when session storage is blocked', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    });

    start({ user: USER, accessToken: 'mock-token', expiresInSeconds: 900 });
    expect(getState().authenticated).toBe(true);

    resetSession({ clearStorage: false });
    expect(restore()).toBe(true);
    expect(getState().authenticated).toBe(true);
    expect(getSessionItem(SESSION_KEY)).toContain('Ana Pérez');
  });

  it('ends the session when the expiry timer fires and clears data managers', async () => {
    const clear = vi.fn();
    registerClearable(clear);
    const ended = vi.fn();
    onEnd(ended);

    start({ user: USER, accessToken: 'mock-token', expiresInSeconds: 5 });
    await vi.advanceTimersByTimeAsync(5_001);

    expect(getState()).toEqual({ authenticated: false, user: null, expiresAt: null });
    expect(getAccessToken()).toBeNull();
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
    expect(clear).toHaveBeenCalledOnce();
    expect(ended).toHaveBeenCalledWith(
      expect.objectContaining({ authenticated: false }),
      'expired',
    );
  });

  it('detects expiry before navigation without announcing it twice', () => {
    const ended = vi.fn();
    onEnd(ended);
    start({ user: USER, accessToken: 'mock-token', expiresInSeconds: 5 });

    vi.setSystemTime(new Date('2026-03-01T12:00:06Z'));

    expect(isValid()).toBe(false);
    expect(getState().authenticated).toBe(false);
    expect(ended).not.toHaveBeenCalled();
  });

  it('notifies new subscribers with the current state and then changes', () => {
    const states = [];
    subscribe((state) => states.push(state.authenticated));

    start({ user: USER, accessToken: 'mock-token', expiresInSeconds: 900 });

    expect(states).toEqual([false, true]);
  });

  it('clears the session and data managers on logout', () => {
    const clear = vi.fn();
    registerClearable(clear);
    const ended = vi.fn();
    onEnd(ended);

    start({ user: USER, accessToken: 'mock-token', expiresInSeconds: 900 });
    end('logout');

    expect(getState().authenticated).toBe(false);
    expect(clear).toHaveBeenCalledOnce();
    expect(ended).toHaveBeenCalledWith(expect.objectContaining({ authenticated: false }), 'logout');
  });

  it('rejects expired or malformed stored sessions', () => {
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ user: USER, expiresAt: Date.now() - 1, accessToken: 'old' }),
    );
    expect(restore()).toBe(false);
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();

    sessionStorage.setItem(SESSION_KEY, '{not-json');
    expect(restore()).toBe(false);
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });
});
