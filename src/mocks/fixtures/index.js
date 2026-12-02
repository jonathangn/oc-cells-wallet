/**
 * Deterministic fictional data.
 *
 * Account numbers use the prefix 9999 and are not valid numbers for any real
 * financial entity. Movement dates are generated relative to the current day.
 *
 * The mock state lives in `../accounts-store.js`, next to the handlers that
 * mutate it, so a transfer can change balances and movements in one place.
 */
export {
  getAccountsState as getMockState,
  resetAccountsState as resetMockState,
} from '../accounts-store.js';
