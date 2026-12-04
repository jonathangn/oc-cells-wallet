import { DataError } from './errors.js';
import { request } from './http-client.js';
import { accountsManager } from './accounts-manager.js';
import { transactionsManager } from './transactions-manager.js';

/**
 * Creates a transfers manager. A successful transfer invalidates the accounts and
 * movements caches so the dashboard shows fresh balances.
 *
 * @param {{
 *   requestImpl?: typeof request,
 *   accounts?: {invalidate: () => void},
 *   transactions?: {invalidate: () => void},
 * }} [options]
 * @returns {{
 *   create: (input: {
 *     sourceAccountId: string,
 *     destination: {type: 'own'|'beneficiary', id: string},
 *     amount: string,
 *     note?: string,
 *   }, options?: {idempotencyKey: string}) => Promise<Record<string, unknown>>,
 * }}
 */
export function createTransfersManager({
  requestImpl = request,
  accounts = accountsManager,
  transactions = transactionsManager,
} = {}) {
  return {
    /**
     * Creates a transfer. The idempotency key is required: it is what makes a
     * retry after a lost response safe.
     *
     * @param {{
     *   sourceAccountId: string,
     *   destination: {type: 'own'|'beneficiary', id: string},
     *   amount: string,
     *   note?: string,
     * }} input
     * @param {{idempotencyKey: string}} options
     * @returns {Promise<Record<string, unknown>>}
     */
    async create(input, { idempotencyKey }) {
      try {
        const payload = await requestImpl('transfers', {
          method: 'POST',
          headers: { 'Idempotency-Key': idempotencyKey },
          body: {
            sourceAccountId: input.sourceAccountId,
            destination: { type: input.destination.type, id: input.destination.id },
            amount: input.amount,
            note: input.note ?? '',
          },
        });

        accounts.invalidate();
        transactions.invalidate();

        return {
          id: String(payload?.id ?? ''),
          reference: String(payload?.reference ?? ''),
          status: String(payload?.status ?? 'completed'),
          amount: String(payload?.amount ?? ''),
          createdAt: String(payload?.createdAt ?? ''),
          source: {
            name: String(payload?.source?.name ?? ''),
            number: String(payload?.source?.number ?? ''),
          },
          destination: {
            name: String(payload?.destination?.name ?? ''),
            number: String(payload?.destination?.number ?? ''),
          },
          note: String(payload?.note ?? ''),
        };
      } catch (error) {
        if (error instanceof DataError) {
          throw error;
        }
        throw new DataError('network-error', { cause: error });
      }
    },
  };
}

/**
 * Shared transfers manager used by pages.
 */
export const transfersManager = createTransfersManager();
