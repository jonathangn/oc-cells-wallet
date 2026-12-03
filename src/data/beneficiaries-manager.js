import { DataError } from './errors.js';
import { request } from './http-client.js';
import { registerClearable } from '../shared/registry.js';

/**
 * Normalizes a beneficiary payload into the domain object used by pages.
 *
 * @param {Record<string, unknown>} beneficiary
 * @returns {{id: string, name: string, bank: string, accountNumber: string, blocked: boolean}}
 */
export function normalizeBeneficiary(beneficiary) {
  return {
    id: String(beneficiary?.id ?? ''),
    name: String(beneficiary?.name ?? ''),
    bank: String(beneficiary?.bank ?? ''),
    accountNumber: String(beneficiary?.accountNumber ?? ''),
    blocked: Boolean(beneficiary?.blocked),
  };
}

/**
 * A cancellation is not a failure the person should see.
 *
 * @param {unknown} error
 * @returns {boolean}
 */
function isAbortError(error) {
  return error instanceof DOMException && error.name === 'AbortError';
}

/**
 * Creates a beneficiaries manager with an in-memory cache.
 *
 * @param {{requestImpl?: typeof request}} [options]
 * @returns {{
 *   list: (options?: {signal?: AbortSignal}) => Promise<Array<{id: string, name: string, bank: string, accountNumber: string, blocked: boolean}>>,
 *   invalidate: () => void,
 * }}
 */
export function createBeneficiariesManager({ requestImpl = request } = {}) {
  /** @type {Array<{id: string, name: string, bank: string, accountNumber: string, blocked: boolean}>|null} */
  let cache = null;

  return {
    /**
     * Lists the beneficiaries of the authenticated person.
     *
     * @param {{signal?: AbortSignal}} [options]
     * @returns {Promise<Array<{id: string, name: string, bank: string, accountNumber: string, blocked: boolean}>>}
     */
    async list({ signal } = {}) {
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      if (cache) {
        return cache;
      }
      try {
        const payload = await requestImpl('beneficiaries', { signal });
        cache = (payload?.beneficiaries ?? []).map((beneficiary) =>
          normalizeBeneficiary(beneficiary),
        );
        return cache;
      } catch (error) {
        if (isAbortError(error)) {
          throw error;
        }
        throw error instanceof DataError ? error : new DataError('network-error', { cause: error });
      }
    },

    /**
     * Drops the cached list.
     *
     * @returns {void}
     */
    invalidate() {
      cache = null;
    },
  };
}

/**
 * Shared beneficiaries manager used by pages.
 */
export const beneficiariesManager = createBeneficiariesManager();

registerClearable(() => beneficiariesManager.invalidate());
