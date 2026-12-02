/**
 * Deterministic fictional data.
 *
 * Account numbers use the reserved-looking prefix 9999 and are not valid numbers
 * for any real financial entity. Nothing here is derived from real people.
 */

const PEOPLE = [
  {
    id: 'p-001',
    name: 'Ana Pérez',
    document: '1000000001',
    phone: '+57 300 000 0000',
  },
  {
    id: 'p-002',
    name: 'Bruno Díaz',
    document: '1000000002',
    phone: '+57 300 000 0001',
  },
];

const ACCOUNTS = [
  {
    id: 'a-001',
    ownerId: 'p-001',
    name: 'Cuenta de ahorros',
    type: 'savings',
    number: '9999000012341001',
    balance: '2350000',
    currency: 'COP',
  },
  {
    id: 'a-002',
    ownerId: 'p-001',
    name: 'Cuenta corriente',
    type: 'checking',
    number: '9999000098762002',
    balance: '890000',
    currency: 'COP',
  },
  {
    id: 'a-003',
    ownerId: 'p-002',
    name: 'Cuenta de ahorros',
    type: 'savings',
    number: '9999000055553003',
    balance: '120000',
    currency: 'COP',
  },
];

const MOVEMENTS = [
  {
    id: 'm-001',
    accountId: 'a-001',
    description: 'Café',
    type: 'expense',
    amount: '8500',
    date: '2026-03-03',
  },
  {
    id: 'm-002',
    accountId: 'a-001',
    description: 'Salario',
    type: 'income',
    amount: '4500000',
    date: '2026-03-01',
  },
  {
    id: 'm-003',
    accountId: 'a-002',
    description: 'Supermercado',
    type: 'expense',
    amount: '132400',
    date: '2026-02-28',
  },
];

function clone(value) {
  return typeof structuredClone === 'function'
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

/** @type {{people: typeof PEOPLE, accounts: typeof ACCOUNTS, movements: typeof MOVEMENTS}} */
let state = {
  people: clone(PEOPLE),
  accounts: clone(ACCOUNTS),
  movements: clone(MOVEMENTS),
};

/**
 * Returns a copy of the current simulated state.
 *
 * @returns {{people: typeof PEOPLE, accounts: typeof ACCOUNTS, movements: typeof MOVEMENTS}}
 */
export function getMockState() {
  return clone(state);
}

/**
 * Restores the deterministic fixtures. Called on reload and by tests.
 *
 * @returns {void}
 */
export function resetMockState() {
  state = {
    people: clone(PEOPLE),
    accounts: clone(ACCOUNTS),
    movements: clone(MOVEMENTS),
  };
}
