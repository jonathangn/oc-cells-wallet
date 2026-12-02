import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataError } from './errors.js';
import { request, resetAuthHooks, resolveUrl, setAuthHooks } from './http-client.js';

describe('http client', () => {
  afterEach(() => {
    resetAuthHooks();
  });

  it('resolves URLs against the configured API base', () => {
    expect(resolveUrl('health', '/api/v1')).toBe('/api/v1/health');
    expect(resolveUrl('/health', '/api/v1/')).toBe('/api/v1/health');
  });

  it('sends the bearer token from the session hook', async () => {
    setAuthHooks({ getToken: () => 'mock.p-001.1.1' });
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ status: 'ok' })));

    await request('health', { fetchImpl });

    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('Bearer mock.p-001.1.1');
  });

  it('ends the session only for an unauthorized 401', async () => {
    const onUnauthorized = vi.fn();
    setAuthHooks({ onUnauthorized });

    const fetchImpl = async () =>
      new Response(JSON.stringify({ code: 'unauthorized' }), { status: 401 });

    await expect(request('auth/me', { fetchImpl })).rejects.toMatchObject({
      status: 401,
      serverCode: 'unauthorized',
    });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it('does not end the session for a 401 invalid-code', async () => {
    const onUnauthorized = vi.fn();
    setAuthHooks({ onUnauthorized });

    const fetchImpl = async () =>
      new Response(JSON.stringify({ code: 'invalid-code', attemptsLeft: 2 }), { status: 401 });

    await expect(request('auth/otp/verify', { fetchImpl })).rejects.toMatchObject({
      serverCode: 'invalid-code',
      details: { code: 'invalid-code', attemptsLeft: 2 },
    });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('returns the parsed JSON body', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ status: 'ok' })));
    await expect(request('health', { fetchImpl })).resolves.toEqual({ status: 'ok' });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it('maps 500 responses to server-error', async () => {
    const fetchImpl = async () => new Response('{}', { status: 500 });
    await expect(request('health', { fetchImpl })).rejects.toMatchObject({
      name: 'DataError',
      code: 'server-error',
      status: 500,
      messageKey: 'cw.errors.server-error',
    });
  });

  it('maps 4xx responses to client-error', async () => {
    const fetchImpl = async () => new Response('{}', { status: 400 });
    await expect(request('health', { fetchImpl })).rejects.toMatchObject({
      code: 'client-error',
      status: 400,
    });
  });

  it('maps network failures to network-error', async () => {
    const fetchImpl = async () => {
      throw new TypeError('Failed to fetch');
    };
    await expect(request('health', { fetchImpl })).rejects.toMatchObject({
      code: 'network-error',
    });
  });

  it('maps an aborted request to timeout', async () => {
    const fetchImpl = (url, { signal }) => {
      void url;
      return new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => {
          const error = new Error('aborted');
          error.name = 'AbortError';
          reject(error);
        });
      });
    };

    const error = await request('health', { fetchImpl, timeoutMs: 5 }).catch((caught) => caught);
    expect(error).toBeInstanceOf(DataError);
    expect(error.code).toBe('timeout');
  });
});
