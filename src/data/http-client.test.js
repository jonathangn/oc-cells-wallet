import { describe, expect, it, vi } from 'vitest';
import { DataError } from './errors.js';
import { request, resolveUrl } from './http-client.js';

describe('http client', () => {
  it('resolves URLs against the configured API base', () => {
    expect(resolveUrl('health', '/api/v1')).toBe('/api/v1/health');
    expect(resolveUrl('/health', '/api/v1/')).toBe('/api/v1/health');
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
