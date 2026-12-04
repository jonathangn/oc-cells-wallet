import { getConfig } from '../config/app-config.js';
import { DataError } from './errors.js';

export const DEFAULT_TIMEOUT_MS = 10000;

/** @type {{getToken: () => string|null, onUnauthorized: (details: Record<string, unknown>) => void}} */
let authHooks = {
  getToken: () => null,
  onUnauthorized: () => {},
};

/**
 * Installs the token provider and the unauthorized handler. Wired from main.js
 * so the data layer does not depend on the session module.
 *
 * @param {{getToken?: () => string|null, onUnauthorized?: (details: Record<string, unknown>) => void}} hooks
 * @returns {void}
 */
export function setAuthHooks(hooks = {}) {
  authHooks = { ...authHooks, ...hooks };
}

/**
 * Restores the default hooks; used by tests.
 *
 * @returns {void}
 */
export function resetAuthHooks() {
  authHooks = {
    getToken: () => null,
    onUnauthorized: () => {},
  };
}

/**
 * Reads an error body without assuming JSON.
 *
 * @param {Response} response
 * @returns {Promise<Record<string, unknown>|null>}
 */
async function readErrorDetails(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Joins a path with the API base URL so the request works under a Pages subpath.
 *
 * @param {string} path
 * @param {string} [base]
 * @returns {string}
 */
export function resolveUrl(path, base = getConfig().apiBaseUrl) {
  if (/^https?:\/\//.test(path)) {
    return path;
  }
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedPath = String(path).replace(/^\//, '');
  return `${normalizedBase}${normalizedPath}`;
}

/**
 * Performs an HTTP request through the single client used by every data manager.
 *
 * A caller `signal` cancels the request (navigation away, a newer request). The
 * client's own timeout stays active either way, and a cancellation is reported
 * as `AbortError` so callers can discard it instead of showing an error.
 *
 * @param {string} path
 * @param {{
 *   method?: string,
 *   body?: unknown,
 *   headers?: Record<string, string>,
 *   timeoutMs?: number,
 *   signal?: AbortSignal|null,
 *   fetchImpl?: typeof fetch,
 * }} [options]
 * @returns {Promise<Record<string, unknown>|null>} The parsed JSON body, or null for empty responses.
 */
export async function request(
  path,
  {
    method = 'GET',
    body,
    headers = {},
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal = null,
    fetchImpl = globalThis.fetch,
  } = {},
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  /**
   * Forwards a caller cancellation to the timeout controller so both share one
   * signal; removed in `finally`.
   *
   * @returns {void}
   */
  const forwardAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', forwardAbort, { once: true });
  }

  const url = resolveUrl(path);
  const absoluteUrl = /^https?:\/\//.test(url)
    ? url
    : new URL(url, globalThis.location?.href ?? 'http://localhost').href;

  const requestHeaders = { ...headers };
  const token = authHooks.getToken();
  if (
    token &&
    !Object.keys(requestHeaders).some((name) => name.toLowerCase() === 'authorization')
  ) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }
  let requestBody = body;
  if (body !== undefined && !(body instanceof FormData) && typeof body !== 'string') {
    requestHeaders['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  try {
    const response = await fetchImpl(absoluteUrl, {
      method,
      headers: requestHeaders,
      body: requestBody,
      signal: controller.signal,
    });

    if (!response.ok) {
      const details = await readErrorDetails(response);
      const error = DataError.fromStatus(response.status, details);
      if (response.status === 401 && details?.code === 'unauthorized') {
        authHooks.onUnauthorized(details);
      }
      throw error;
    }

    if (response.status === 204) {
      return null;
    }

    return await response.json();
  } catch (error) {
    if (error instanceof DataError) {
      throw error;
    }
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    if (controller.signal.aborted) {
      throw new DataError('timeout', { cause: error });
    }
    throw new DataError('network-error', { cause: error });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}
