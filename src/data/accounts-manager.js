import { request } from './http-client.js';
import { DataError } from './errors.js';
import { registerClearable } from '../shared/registry.js';

/**
 * Normalizes an account payload into the domain object used by pages.
 *
 * @param {Record<string, unknown>} account
 * @returns {{id: string, name: string, type: 'savings'|'checking'|'credit-card'|'other', number: string, balance: string, currency: string}}
 */
export function normalizeAccount(account) {
  return {
    id: String(account?.id ?? ''),
    name: String(account?.name ?? ''),
    type: String(account?.type ?? 'other'),
    number: String(account?.number ?? ''),
    balance: String(account?.balance ?? '0'),
    currency: String(account?.currency ?? 'COP'),
  };
}

/**
 * Converts any thrown value into a `DataError`, keeping API business codes.
 *
 * @param {unknown} error
 * @returns {DataError}
 */
function toDataError(error) {
  if (error instanceof DataError) {
    return error;
  }
  return new DataError('network-error', { cause: error });
}

/**
 * A cancellation is not a failure the person should see, so it keeps its own
 * name and the pages discard it instead of rendering an error.
 *
 * @param {unknown} error
 * @returns {boolean}
 */
export function isAbortError(error) {
  return error instanceof DOMException && error.name === 'AbortError';
}

/**
 * Creates an accounts manager. The cache is private to the instance and is registered for
 * cleanup at session end, so a new session never reads a previous balance.
 *
 * @param {{requestImpl?: typeof request}} [options]
 * @returns {{
 *   list: (options?: {signal?: AbortSignal}) => Promise<Array<{id: string, name: string, type: string, number: string, balance: string, currency: string}>>,
 *   get: (id: string, options?: {signal?: AbortSignal}) => Promise<{id: string, name: string, type: string, number: string, balance: string, currency: string}>,
 *   invalidate: () => void,
 *   findCached: (id: string) => ({id: string, name: string, type: string, number: string, balance: string, currency: string}|null),
 * }}
 */
export function createAccountsManager({ requestImpl = request } = {}) {
  /** @type {Array<{id: string, name: string, type: string, number: string, balance: string, currency: string}>|null} */
  let cache = null;
  /** @type {Map<string, ReturnType<typeof normalizeAccount>>} */
  const byId = new Map();

  /**
   * Throws the abort error so callers can distinguish a cancellation from a
   * failure without showing a message.
   *
   * @param {AbortSignal|undefined} signal
   * @returns {void}
   */
  function throwIfAborted(signal) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
  }

  return {
    /**
     * Lists the accounts of the authenticated person, from cache when available.
     *
     * @param {{signal?: AbortSignal}} [options]
     * @returns {Promise<Array<{id: string, name: string, type: string, number: string, balance: string, currency: string}>>}
     */
    async list({ signal } = {}) {
      throwIfAborted(signal);
      if (cache) {
        return cache;
      }
      try {
        const payload = await requestImpl('accounts', { signal });
        const accounts = (payload?.accounts ?? []).map((account) => normalizeAccount(account));
        byId.clear();
        for (const account of accounts) {
          byId.set(account.id, account);
        }
        cache = accounts;
        return accounts;
      } catch (error) {
        if (isAbortError(error)) {
          throw error;
        }
        throw toDataError(error);
      }
    },

    /**
     * Fetches one account by id, from cache when the list is already loaded.
     *
     * @param {string} id
     * @param {{signal?: AbortSignal}} [options]
     * @returns {Promise<{id: string, name: string, type: string, number: string, balance: string, currency: string}>}
     */
    async get(id, { signal } = {}) {
      throwIfAborted(signal);
      const cached = byId.get(id);
      if (cached) {
        return cached;
      }
      try {
        const payload = await requestImpl(`accounts/${encodeURIComponent(id)}`, { signal });
        const account = normalizeAccount(payload?.account);
        byId.set(account.id, account);
        return account;
      } catch (error) {
        if (isAbortError(error)) {
          throw error;
        }
        throw toDataError(error);
      }
    },

    /**
     * Returns a cached account without a request, or null.
     *
     * @param {string} id
     * @returns {{id: string, name: string, type: string, number: string, balance: string, currency: string}|null}
     */
    findCached(id) {
      return byId.get(id) ?? null;
    },

    /**
     * Drops the cached list and accounts.
     *
     * @returns {void}
     */
    invalidate() {
      cache = null;
      byId.clear();
    },
  };
}

/**
 * Shared accounts manager used by pages.
 */
export const accountsManager = createAccountsManager();

registerClearable(() => accountsManager.invalidate());
