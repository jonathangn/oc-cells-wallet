import { ACCOUNTS } from './fixtures/accounts.js';
import { buildTransactions } from './fixtures/transactions.js';

function clone(value) {
  return typeof structuredClone === 'function'
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

/**
 * Builds the initial simulated state for a day.
 *
 * @param {{now?: () => Date}} [options]
 * @returns {{accounts: Array<Record<string, unknown>>, transactions: Array<Record<string, unknown>>}}
 */
function initialState({ now = () => new Date() } = {}) {
  return {
    accounts: clone(ACCOUNTS).map((entry) => ({ ...entry })),
    transactions: clone(buildTransactions({ now })),
  };
}

/**
 * Mutable state shared by the accounts and transfers handlers, so a transfer
 * changes the balances and the movements the dashboard reads afterwards.
 *
 * @type {{accounts: Array<Record<string, unknown>>, transactions: Array<Record<string, unknown>>}}
 */
let state = initialState();

/**
 * Returns a copy of the account and movement state.
 *
 * @returns {{accounts: Array<Record<string, unknown>>, transactions: Array<Record<string, unknown>>}}
 */
export function getAccountsState() {
  return clone(state);
}

/**
 * Replaces the whole state, used by the transfers handler after a mutation.
 *
 * @param {{accounts: Array<Record<string, unknown>>, transactions: Array<Record<string, unknown>>}} next
 * @returns {void}
 */
export function setAccountsState(next) {
  state = clone(next);
}

/**
 * Restores the deterministic fixtures.
 *
 * @param {{now?: () => Date}} [options]
 * @returns {void}
 */
export function resetAccountsState(options) {
  state = initialState(options);
}
