import { getConfig } from '../config/app-config.js';
import { DataError } from './errors.js';

export const DEFAULT_TIMEOUT_MS = 10000;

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
 * @param {string} path
 * @param {{
 *   method?: string,
 *   body?: unknown,
 *   headers?: Record<string, string>,
 *   timeoutMs?: number,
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
    fetchImpl = globalThis.fetch,
  } = {},
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const url = resolveUrl(path);
  const absoluteUrl = /^https?:\/\//.test(url)
    ? url
    : new URL(url, globalThis.location?.href ?? 'http://localhost').href;

  const requestHeaders = { ...headers };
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
      throw DataError.fromStatus(response.status);
    }

    if (response.status === 204) {
      return null;
    }

    return await response.json();
  } catch (error) {
    if (error instanceof DataError) {
      throw error;
    }
    if (controller.signal.aborted) {
      throw new DataError('timeout', { cause: error });
    }
    throw new DataError('network-error', { cause: error });
  } finally {
    clearTimeout(timer);
  }
}
