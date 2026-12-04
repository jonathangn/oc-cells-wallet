/**
 * Fictional movements used by the simulated API.
 *
 * Dates are generated relative to the current day so the lists always show "Hoy"
 * and "Ayer" without hard-coded dates; the clock is injectable so unit tests can
 * assert on a fixed day. Amounts are signed decimal strings: expenses are
 * negative, income is positive. Merchants, references and categories are made up.
 */

/**
 * Movement templates, expressed as whole days before today. `time` keeps a
 * plausible hour so the detail dialog can show a date and a time.
 *
 * @type {ReadonlyArray<{id: string, accountId: string, description: string, amount: string, daysAgo: number, time: string, status: 'completed'|'pending'|'failed', category: string, reference: string}>}
 */
export const TRANSACTION_TEMPLATES = Object.freeze([
  Object.freeze({
    id: 'm-001',
    accountId: 'a-001',
    description: 'Salario',
    amount: '4500000',
    daysAgo: 0,
    time: '08:15',
    status: 'completed',
    category: 'salary',
    reference: 'REF-2026-0001',
  }),
  Object.freeze({
    id: 'm-002',
    accountId: 'a-001',
    description: 'Supermercado',
    amount: '-85000',
    daysAgo: 0,
    time: '18:40',
    status: 'completed',
    category: 'groceries',
    reference: 'REF-2026-0002',
  }),
  Object.freeze({
    id: 'm-003',
    accountId: 'a-001',
    description: 'Taxi',
    amount: '-25000',
    daysAgo: 1,
    time: '07:05',
    status: 'completed',
    category: 'transport',
    reference: 'REF-2026-0003',
  }),
  Object.freeze({
    id: 'm-004',
    accountId: 'a-001',
    description: 'Energía',
    amount: '-132400',
    daysAgo: 1,
    time: '21:10',
    status: 'pending',
    category: 'utilities',
    reference: 'REF-2026-0004',
  }),
  Object.freeze({
    id: 'm-005',
    accountId: 'a-001',
    description: 'Cine',
    amount: '-42000',
    daysAgo: 3,
    time: '20:00',
    status: 'failed',
    category: 'entertainment',
    reference: 'REF-2026-0005',
  }),
  Object.freeze({
    id: 'm-006',
    accountId: 'a-001',
    description: 'Transferencia recibida',
    amount: '200000',
    daysAgo: 6,
    time: '12:30',
    status: 'completed',
    category: 'transfer',
    reference: 'REF-2026-0006',
  }),
  Object.freeze({
    id: 'm-007',
    accountId: 'a-002',
    description: 'Papelería',
    amount: '-18900',
    daysAgo: 1,
    time: '10:12',
    status: 'completed',
    category: 'shopping',
    reference: 'REF-2026-0007',
  }),
  Object.freeze({
    id: 'm-008',
    accountId: 'a-002',
    description: 'Arriendo',
    amount: '-1200000',
    daysAgo: 2,
    time: '09:00',
    status: 'completed',
    category: 'housing',
    reference: 'REF-2026-0008',
  }),
  Object.freeze({
    id: 'm-009',
    accountId: 'a-002',
    description: 'Restaurante',
    amount: '-64000',
    daysAgo: 8,
    time: '13:45',
    status: 'completed',
    category: 'restaurants',
    reference: 'REF-2026-0009',
  }),
  Object.freeze({
    id: 'm-010',
    accountId: 'a-003',
    description: 'Compra en línea',
    amount: '-159000',
    daysAgo: 0,
    time: '11:20',
    status: 'completed',
    category: 'shopping',
    reference: 'REF-2026-0010',
  }),
  Object.freeze({
    id: 'm-011',
    accountId: 'a-003',
    description: 'Pago tarjeta',
    amount: '400000',
    daysAgo: 4,
    time: '16:00',
    status: 'completed',
    category: 'transfer',
    reference: 'REF-2026-0011',
  }),
]);

/**
 * Builds the ISO timestamp of a template relative to a reference day.
 *
 * @param {Date} now Reference instant.
 * @param {{daysAgo: number, time: string}} template
 * @returns {string}
 */
function isoFor(now, { daysAgo, time }) {
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
  date.setHours(hours, minutes, 0, 0);
  return date.toISOString();
}

/**
 * Builds a fresh, deterministically dated movement list for the given day.
 *
 * @param {{now?: () => Date}} [options]
 * @returns {Array<{id: string, accountId: string, description: string, amount: string, date: string, status: string, category: string, reference: string}>}
 */
export function buildTransactions({ now = () => new Date() } = {}) {
  const reference = now();
  return TRANSACTION_TEMPLATES.map((template) => ({
    id: template.id,
    accountId: template.accountId,
    description: template.description,
    amount: template.amount,
    date: isoFor(reference, template),
    status: template.status,
    category: template.category,
    reference: template.reference,
  }));
}

/**
 * Sorts movements from the most recent to the oldest.
 *
 * @param {{date: string}[]} transactions
 * @returns {{date: string}[]} A new sorted array.
 */
export function sortByDateDesc(transactions) {
  return [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date));
}
