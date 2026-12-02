import { getAccountsState } from '../accounts-store.js';
import { authenticatedUser, unauthorizedResponse } from './auth.js';
import { delay, getLatency, getScenario } from '../scenarios.js';

export const DEFAULT_TRANSACTION_LIMIT = 20;
export const MAX_TRANSACTION_LIMIT = 50;

/**
 * @param {number} status
 * @param {string} code
 * @param {Record<string, unknown>} [extra]
 * @returns {Response}
 */
function errorResponse(status, code, extra = {}) {
  return Response.json({ code, ...extra }, { status });
}

/**
 * Applies latency and the shared error scenarios to the accounts resources.
 *
 * `server-error` fails every request; `empty` is handled by the list endpoint,
 * which is the only one where an empty collection is meaningful.
 *
 * @returns {Promise<Response|null>}
 */
async function beforeRequest() {
  const scenario = getScenario();
  await delay(getLatency(scenario));
  if (scenario === 'server-error') {
    return errorResponse(500, 'server-error');
  }
  return null;
}

/**
 * Guards every accounts endpoint with a valid token.
 *
 * @param {Request} request
 * @returns {{id: string, name: string}|null}
 */
function authorizedUser(request) {
  return authenticatedUser(request);
}

/**
 * Masks an account number, keeping the last four digits.
 *
 * @param {string} number
 * @returns {string}
 */
export function maskAccountNumber(number) {
  const digits = String(number ?? '');
  const lastFour = digits.slice(-4);
  return `•••• ${lastFour}`;
}

/**
 * Shape of an account in API responses.
 *
 * @param {Record<string, unknown>} account
 * @returns {{id: string, name: string, type: string, number: string, balance: string, currency: string}}
 */
function accountPayload(account) {
  return {
    id: String(account.id),
    name: String(account.name),
    type: String(account.type),
    number: String(account.number),
    balance: String(account.balance),
    currency: String(account.currency),
  };
}

/**
 * Parses the limit query parameter, applying the default and the cap.
 *
 * @param {Request} request
 * @returns {number}
 */
export function parseLimit(request) {
  const raw = new URL(request.url).searchParams.get('limit');
  if (raw === null) {
    return DEFAULT_TRANSACTION_LIMIT;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_TRANSACTION_LIMIT;
  }
  return Math.min(parsed, MAX_TRANSACTION_LIMIT);
}

/**
 * GET /api/v1/accounts
 *
 * @param {{request: Request}} info
 * @returns {Promise<Response>}
 */
export async function listAccountsResolver({ request }) {
  const failed = await beforeRequest();
  if (failed) {
    return failed;
  }

  const user = authorizedUser(request);
  if (!user) {
    return unauthorizedResponse();
  }

  if (getScenario() === 'empty') {
    return Response.json({ accounts: [] });
  }

  const { accounts } = getAccountsState();
  return Response.json({
    accounts: accounts
      .filter((account) => account.ownerId === user.id)
      .map((account) => accountPayload(account)),
  });
}

/**
 * Finds an account of the authenticated person.
 *
 * @param {string} id
 * @param {string} ownerId
 * @returns {Record<string, unknown>|null}
 */
function findOwnedAccount(id, ownerId) {
  const { accounts } = getAccountsState();
  return accounts.find((account) => account.id === id && account.ownerId === ownerId) ?? null;
}

/**
 * GET /api/v1/accounts/:id
 *
 * @param {{request: Request, params: Record<string, string>}} info
 * @returns {Promise<Response>}
 */
export async function getAccountResolver({ request, params }) {
  const failed = await beforeRequest();
  if (failed) {
    return failed;
  }

  const user = authorizedUser(request);
  if (!user) {
    return unauthorizedResponse();
  }

  const account = findOwnedAccount(String(params.id), user.id);
  if (!account) {
    return errorResponse(404, 'not-found');
  }
  return Response.json({ account: accountPayload(account) });
}

/**
 * GET /api/v1/accounts/:id/transactions?limit=n
 *
 * @param {{request: Request, params: Record<string, string>}} info
 * @returns {Promise<Response>}
 */
export async function listTransactionsResolver({ request, params }) {
  const failed = await beforeRequest();
  if (failed) {
    return failed;
  }

  const user = authorizedUser(request);
  if (!user) {
    return unauthorizedResponse();
  }

  const account = findOwnedAccount(String(params.id), user.id);
  if (!account) {
    return errorResponse(404, 'not-found');
  }

  const limit = parseLimit(request);
  const { transactions } = getAccountsState();
  const forAccount = transactions
    .filter((transaction) => transaction.accountId === account.id)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, limit)
    .map((transaction) => ({
      id: String(transaction.id),
      description: String(transaction.description),
      amount: String(transaction.amount),
      date: String(transaction.date),
      status: String(transaction.status),
      category: String(transaction.category),
      reference: String(transaction.reference),
    }));

  return Response.json({ transactions: forAccount });
}
