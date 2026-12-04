import { getAccountsState, setAccountsState } from '../accounts-store.js';
import { beneficiariesOf, findBeneficiary } from '../fixtures/beneficiaries.js';
import { authenticatedUser, unauthorizedResponse } from './auth.js';
import { delay, getLatency, getScenario } from '../scenarios.js';

export const MIN_AMOUNT = 1000;
export const TRANSFER_LIMIT = 5000000;
export const TRANSFER_CATEGORY = 'transfer';

/** @type {Map<string, {fingerprint: string, response: Record<string, unknown>, status: number, applied: boolean}>} */
const byIdempotencyKey = new Map();
/** @type {Set<string>} */
const keysThatLostAResponse = new Set();
let sequence = 0;

/**
 * Restores the idempotency memory; tests call it between cases.
 *
 * @returns {void}
 */
export function resetTransfersState() {
  byIdempotencyKey.clear();
  keysThatLostAResponse.clear();
  sequence = 0;
}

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
 * Applies latency and the shared failure scenarios.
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
 * @param {Request} request
 * @returns {Promise<Record<string, unknown>>}
 */
async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

/**
 * Masks an account number, keeping the last four digits.
 *
 * @param {string} number
 * @returns {string}
 */
function maskNumber(number) {
  return `•••• ${String(number ?? '').slice(-4)}`;
}

/**
 * Identity of a request body, so a reused key with different data can be rejected.
 *
 * @param {{sourceAccountId: string, destinationType: string, destinationId: string, amount: string, note: string}} payload
 * @returns {string}
 */
export function fingerprintOf(payload) {
  return JSON.stringify([
    payload.sourceAccountId,
    payload.destinationType,
    payload.destinationId,
    payload.amount,
    payload.note,
  ]);
}

/**
 * GET /api/v1/beneficiaries
 *
 * @param {{request: Request}} info
 * @returns {Promise<Response>}
 */
export async function listBeneficiariesResolver({ request }) {
  const failed = await beforeRequest();
  if (failed) {
    return failed;
  }

  const user = authenticatedUser(request);
  if (!user) {
    return unauthorizedResponse();
  }

  return Response.json({
    beneficiaries: beneficiariesOf(user.id).map((beneficiary) => ({
      id: beneficiary.id,
      name: beneficiary.name,
      bank: beneficiary.bank,
      accountNumber: beneficiary.accountNumber,
      blocked: beneficiary.blocked,
    })),
  });
}

/**
 * Adds a movement to the account, keeping the list ordered by date.
 *
 * @param {Record<string, unknown>[]} transactions
 * @param {Record<string, unknown>} movement
 * @returns {Record<string, unknown>[]}
 */
function withMovement(transactions, movement) {
  return [...transactions, movement].sort((a, b) => new Date(b.date) - new Date(a.date));
}

/**
 * Applies a successful transfer to the in-memory balances and movements.
 *
 * @param {{accounts: Record<string, unknown>[], transactions: Record<string, unknown>[]}} state
 * @param {{
 *   source: Record<string, unknown>,
 *   destination: Record<string, unknown>,
 *   destinationType: 'own'|'beneficiary',
 *   amount: number,
 *   reference: string,
 *   createdAt: string,
 *   description: string,
 * }} options
 * @returns {void}
 */
function applyTransfer(
  state,
  { source, destination, destinationType, amount, reference, createdAt, description },
) {
  for (const account of state.accounts) {
    if (account.id === source.id) {
      account.balance = String(Number(account.balance) - amount);
    }
    if (destinationType === 'own' && account.id === destination.id) {
      account.balance = String(Number(account.balance) + amount);
    }
  }

  const nextId = () => `m-${String(++sequence).padStart(3, '0')}`;
  state.transactions = withMovement(state.transactions, {
    id: nextId(),
    accountId: source.id,
    description,
    amount: String(-amount),
    date: createdAt,
    status: 'completed',
    category: TRANSFER_CATEGORY,
    reference,
  });

  if (destinationType === 'own') {
    state.transactions = withMovement(state.transactions, {
      id: nextId(),
      accountId: destination.id,
      description: `Transferencia recibida de ${source.name}`,
      amount: String(amount),
      date: createdAt,
      status: 'completed',
      category: TRANSFER_CATEGORY,
      reference,
    });
  }
}

/**
 * POST /api/v1/transfers
 *
 * @param {{request: Request}} info
 * @returns {Promise<Response>}
 */
export async function createTransferResolver({ request }) {
  const failed = await beforeRequest();
  if (failed) {
    return failed;
  }

  const user = authenticatedUser(request);
  if (!user) {
    return unauthorizedResponse();
  }

  const key = request.headers.get('idempotency-key');
  if (!key) {
    return errorResponse(400, 'missing-idempotency-key');
  }

  const body = await readBody(request);
  const amount = Number(body.amount);
  const payload = {
    sourceAccountId: String(body.sourceAccountId ?? ''),
    destinationType: String(body.destination?.type ?? ''),
    destinationId: String(body.destination?.id ?? ''),
    amount: String(body.amount ?? ''),
    note: String(body.note ?? ''),
  };
  const fingerprint = fingerprintOf(payload);

  const previous = byIdempotencyKey.get(key);
  if (previous) {
    if (previous.fingerprint !== fingerprint) {
      return errorResponse(409, 'idempotency-conflict');
    }
    return Response.json(previous.response, { status: previous.status });
  }

  const state = getAccountsState();
  const source = state.accounts.find(
    (account) => account.id === payload.sourceAccountId && account.ownerId === user.id,
  );
  if (!source || !['savings', 'checking'].includes(String(source.type))) {
    return errorResponse(422, 'invalid-source');
  }

  if (!Number.isFinite(amount) || amount < MIN_AMOUNT) {
    return errorResponse(422, 'invalid-amount', { min: MIN_AMOUNT });
  }

  if (amount > TRANSFER_LIMIT) {
    return errorResponse(422, 'limit-exceeded', { limit: TRANSFER_LIMIT });
  }

  if (amount > Number(source.balance)) {
    // Never reveal the balance, not even inside the error.
    return errorResponse(422, 'insufficient-funds');
  }

  let destination;
  if (payload.destinationType === 'own') {
    destination = state.accounts.find(
      (account) => account.id === payload.destinationId && account.ownerId === user.id,
    );
    if (!destination) {
      return errorResponse(422, 'invalid-destination');
    }
    if (destination.id === source.id) {
      return errorResponse(422, 'same-account');
    }
  } else if (payload.destinationType === 'beneficiary') {
    const beneficiary = findBeneficiary(payload.destinationId, user.id);
    if (!beneficiary || beneficiary.blocked) {
      return errorResponse(422, 'invalid-destination');
    }
    destination = {
      id: beneficiary.id,
      name: beneficiary.name,
      number: beneficiary.accountNumber,
      type: 'beneficiary',
    };
  } else {
    return errorResponse(422, 'invalid-destination');
  }

  const reference = `TRF-${Date.now()}-${String(++sequence).padStart(4, '0')}`;
  const createdAt = new Date().toISOString();
  const name = destination.name;
  applyTransfer(state, {
    source,
    destination,
    destinationType: payload.destinationType,
    amount,
    reference,
    createdAt,
    description: `Transferencia a ${name}`,
  });
  setAccountsState(state);

  const response = {
    id: reference,
    reference,
    status: 'completed',
    amount: String(amount),
    createdAt,
    source: { name: String(source.name), number: maskNumber(source.number) },
    destination: { name: String(destination.name), number: maskNumber(destination.number) },
    note: payload.note,
  };

  byIdempotencyKey.set(key, { fingerprint, response, status: 201, applied: true });

  if (getScenario() === 'transfer-lost-response') {
    keysThatLostAResponse.add(key);
    return Response.error();
  }

  return Response.json(response, { status: 201 });
}

/**
 * Whether a key already produced a response that the client lost.
 *
 * @param {string} key
 * @returns {boolean}
 */
export function lostResponseFor(key) {
  return keysThatLostAResponse.has(key);
}
