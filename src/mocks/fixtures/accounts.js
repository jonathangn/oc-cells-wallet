/**
 * Fictional accounts used by the simulated API.
 *
 * Every account number uses the prefix 9999, which is not a valid prefix for any
 * real financial entity in Colombia, and the balances are made-up COP amounts.
 * Nothing here comes from real people or real banks.
 *
 * The demo person (p-001) owns one account of each type so the dashboard can show
 * savings, checking and credit card side by side.
 */

export const ACCOUNT_TYPES = Object.freeze(['savings', 'checking', 'credit-card']);

export const ACCOUNTS = Object.freeze([
  Object.freeze({
    id: 'a-001',
    ownerId: 'p-001',
    name: 'Cuenta de ahorros',
    type: 'savings',
    number: '9999000012341001',
    balance: '2350000',
    currency: 'COP',
  }),
  Object.freeze({
    id: 'a-002',
    ownerId: 'p-001',
    name: 'Cuenta corriente',
    type: 'checking',
    number: '9999000098762002',
    balance: '890000',
    currency: 'COP',
  }),
  Object.freeze({
    id: 'a-003',
    ownerId: 'p-001',
    name: 'Tarjeta de crédito',
    type: 'credit-card',
    number: '9999000055553003',
    balance: '120000',
    currency: 'COP',
  }),
]);

/**
 * Returns the accounts owned by a person.
 *
 * @param {string} ownerId
 * @returns {typeof ACCOUNTS[number][]}
 */
export function accountsOf(ownerId) {
  return ACCOUNTS.filter((account) => account.ownerId === ownerId);
}

/**
 * Finds an account owned by a person.
 *
 * @param {string} id
 * @param {string} ownerId
 * @returns {typeof ACCOUNTS[number]|null}
 */
export function findAccount(id, ownerId) {
  return ACCOUNTS.find((account) => account.id === id && account.ownerId === ownerId) ?? null;
}
