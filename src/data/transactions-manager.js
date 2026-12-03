import { DataError } from './errors.js';
import { request } from './http-client.js';
import { registerClearable } from '../shared/registry.js';

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 50;

/**
 * Normalizes a movement payload into the domain object used by pages.
 *
 * @param {Record<string, unknown>} transaction
 * @returns {{id: string, description: string, amount: string, date: string, status: 'completed'|'pending'|'failed', category: string, reference: string}}
 */
export function normalizeTransaction(transaction) {
  return {
    id: String(transaction?.id ?? ''),
    description: String(transaction?.description ?? ''),
    amount: String(transaction?.amount ?? '0'),
    date: String(transaction?.date ?? ''),
    status: String(transaction?.status ?? 'completed'),
    category: String(transaction?.category ?? 'other'),
    reference: String(transaction?.reference ?? ''),
  };
}

/**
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
 * Creates a transactions manager with an in-memory cache keyed by account and
 * limit. Leaving the page aborts the request, and the cache is dropped when the
 * session ends.
 *
 * @param {{requestImpl?: typeof request}} [options]
 * @returns {{
 *   listByAccount: (accountId: string, options?: {limit?: number, signal?: AbortSignal, force?: boolean}) => Promise<Array<{id: string, description: string, amount: string, date: string, status: string, category: string, reference: string}>>,
 *   invalidate: (accountId?: string) => void,
 * }}
 */
export function createTransactionsManager({ requestImpl = request } = {}) {
  /** @type {Map<string, Array<ReturnType<typeof normalizeTransaction>>>} */
  const cache = new Map();

  return {
    /**
     * Lists the most recent movements of an account, newest first.
     *
     * @param {string} accountId
     * @param {{limit?: number, signal?: AbortSignal, force?: boolean}} [options]
     * @returns {Promise<Array<{id: string, description: string, amount: string, date: string, status: string, category: string, reference: string}>>}
     */
    async listByAccount(accountId, { limit = DEFAULT_LIMIT, signal, force = false } = {}) {
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      const capped = Math.min(Math.max(1, limit), MAX_LIMIT);
      const key = `${accountId}:${capped}`;
      if (!force && cache.has(key)) {
        return cache.get(key);
      }

      try {
        const payload = await requestImpl(
          `accounts/${encodeURIComponent(accountId)}/transactions?limit=${capped}`,
          { signal },
        );
        const transactions = (payload?.transactions ?? []).map((transaction) =>
          normalizeTransaction(transaction),
        );
        cache.set(key, transactions);
        return transactions;
      } catch (error) {
        if (isAbortError(error)) {
          throw error;
        }
        throw toDataError(error);
      }
    },

    /**
     * Drops the cache for one account, or for every account.
     *
     * @param {string} [accountId]
     * @returns {void}
     */
    invalidate(accountId) {
      if (accountId === undefined) {
        cache.clear();
        return;
      }
      for (const key of [...cache.keys()]) {
        if (key.startsWith(`${accountId}:`)) {
          cache.delete(key);
        }
      }
    },
  };
}

/**
 * Shared transactions manager used by pages.
 */
export const transactionsManager = createTransactionsManager();

registerClearable(() => transactionsManager.invalidate());
