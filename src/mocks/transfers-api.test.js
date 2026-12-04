// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { accountsManager } from '../data/accounts-manager.js';
import { transactionsManager } from '../data/transactions-manager.js';
import { createTransfersManager } from '../data/transfers-manager.js';
import { createBeneficiariesManager } from '../data/beneficiaries-manager.js';
import { setAuthHooks } from '../data/http-client.js';
import { DataError } from '../data/errors.js';
import { resetAccountsState } from './accounts-store.js';
import { server } from './node.js';
import { resetScenario, setLatencyOverride, setScenario } from './scenarios.js';
import { resetTransfersState } from './handlers/transfers.js';

const FIXED_DAY = () => new Date('2026-03-15T12:00:00Z');

/**
 * @param {string} userId
 * @returns {string}
 */
function validToken(userId) {
  return `mock.${userId}.${Date.now() + 900_000}.1`;
}

/**
 * Calls the simulated API directly.
 *
 * @param {string} path
 * @param {{token?: string|null, method?: string, body?: unknown, key?: string|null}} [options]
 * @returns {Promise<{status: number, body: Record<string, unknown>|null}>}
 */
async function api(path, { token = validToken('p-001'), method = 'GET', body, key } = {}) {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (key) {
    headers['Idempotency-Key'] = key;
  }
  const response = await fetch(`http://localhost/api/v1${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

/**
 * @param {{amount?: string, destination?: {type: string, id: string}, source?: string}} [options]
 * @returns {Record<string, unknown>}
 */
function transfer({
  amount = '100000',
  destination = { type: 'beneficiary', id: 'b-001' },
  source = 'a-001',
} = {}) {
  return { sourceAccountId: source, destination, amount, note: 'Prueba' };
}

describe('transfers API', () => {
  beforeAll(() => {
    server.listen({ onUnhandledRequest: 'error' });
  });

  afterAll(() => {
    server.close();
  });

  beforeEach(() => {
    resetScenario();
    setLatencyOverride(0);
    setScenario('default');
    resetAccountsState({ now: FIXED_DAY });
    resetTransfersState();
    setAuthHooks({ getToken: () => validToken('p-001') });
    accountsManager.invalidate();
    transactionsManager.invalidate();
  });

  describe('GET /beneficiaries', () => {
    it('returns at least three beneficiaries, one of them blocked', async () => {
      const { status, body } = await api('/beneficiaries');

      expect(status).toBe(200);
      expect(body.beneficiaries.length).toBeGreaterThanOrEqual(3);
      expect(body.beneficiaries.some((entry) => entry.blocked)).toBe(true);
      expect(body.beneficiaries[0]).toEqual({
        id: expect.any(String),
        name: expect.any(String),
        bank: expect.any(String),
        accountNumber: expect.stringMatching(/^9999\d{12}$/),
        blocked: expect.any(Boolean),
      });
    });

    it('rejects a request without a token', async () => {
      const { status, body } = await api('/beneficiaries', { token: null });

      expect(status).toBe(401);
      expect(body).toEqual({ code: 'unauthorized' });
    });

    it('fails with 500 under the server-error scenario', async () => {
      setScenario('server-error');

      const { status } = await api('/beneficiaries');

      expect(status).toBe(500);
    });
  });

  describe('POST /transfers', () => {
    it('creates a transfer to a beneficiary with a reference and masked parties', async () => {
      const { status, body } = await api('/transfers', {
        method: 'POST',
        body: transfer(),
        key: 'k-1',
      });

      expect(status).toBe(201);
      expect(body).toMatchObject({
        id: expect.any(String),
        reference: expect.stringMatching(/^TRF-/),
        status: 'completed',
        amount: '100000',
      });
      expect(body.source).toEqual({ name: 'Cuenta de ahorros', number: '•••• 1001' });
      expect(body.destination).toEqual({ name: 'Café La Esquina', number: '•••• 1001' });
      expect(JSON.stringify(body)).not.toContain('9999000012341001');
    });

    it('requires the idempotency key', async () => {
      const { status, body } = await api('/transfers', { method: 'POST', body: transfer() });

      expect(status).toBe(400);
      expect(body).toEqual({ code: 'missing-idempotency-key' });
    });

    it('rejects a request without a token', async () => {
      const { status } = await api('/transfers', {
        method: 'POST',
        body: transfer(),
        key: 'k',
        token: null,
      });

      expect(status).toBe(401);
    });

    it('rejects an amount below the minimum', async () => {
      const { status, body } = await api('/transfers', {
        method: 'POST',
        body: transfer({ amount: '500' }),
        key: 'k-2',
      });

      expect(status).toBe(422);
      expect(body.code).toBe('invalid-amount');
    });

    it('rejects a non-numeric amount', async () => {
      const { status, body } = await api('/transfers', {
        method: 'POST',
        body: transfer({ amount: 'abc' }),
        key: 'k-3',
      });

      expect(status).toBe(422);
      expect(body.code).toBe('invalid-amount');
    });

    it('rejects an amount over the per-transfer limit and returns the limit', async () => {
      const { status, body } = await api('/transfers', {
        method: 'POST',
        body: transfer({ amount: '6000000' }),
        key: 'k-4',
      });

      expect(status).toBe(422);
      expect(body).toEqual({ code: 'limit-exceeded', limit: 5000000 });
    });

    it('rejects an amount over the balance without revealing the balance', async () => {
      const { status, body } = await api('/transfers', {
        method: 'POST',
        body: transfer({ amount: '2400000', source: 'a-002' }),
        key: 'k-5',
      });

      expect(status).toBe(422);
      expect(body).toEqual({ code: 'insufficient-funds' });
      expect(JSON.stringify(body)).not.toContain('890000');
    });

    it('rejects the same account as origin and destination', async () => {
      const { status, body } = await api('/transfers', {
        method: 'POST',
        body: transfer({ destination: { type: 'own', id: 'a-001' } }),
        key: 'k-6',
      });

      expect(status).toBe(422);
      expect(body.code).toBe('same-account');
    });

    it('rejects a credit card as origin', async () => {
      const { status, body } = await api('/transfers', {
        method: 'POST',
        body: transfer({ source: 'a-003' }),
        key: 'k-7',
      });

      expect(status).toBe(422);
      expect(body.code).toBe('invalid-source');
    });

    it('rejects an unknown origin', async () => {
      const { status, body } = await api('/transfers', {
        method: 'POST',
        body: transfer({ source: 'no-existe' }),
        key: 'k-8',
      });

      expect(status).toBe(422);
      expect(body.code).toBe('invalid-source');
    });

    it('rejects a blocked beneficiary as an invalid destination', async () => {
      const { status, body } = await api('/transfers', {
        method: 'POST',
        body: transfer({ destination: { type: 'beneficiary', id: 'b-003' } }),
        key: 'k-9',
      });

      expect(status).toBe(422);
      expect(body.code).toBe('invalid-destination');
    });

    it('rejects an unknown destination', async () => {
      const { status, body } = await api('/transfers', {
        method: 'POST',
        body: transfer({ destination: { type: 'beneficiary', id: 'no-existe' } }),
        key: 'k-10',
      });

      expect(status).toBe(422);
      expect(body.code).toBe('invalid-destination');
    });
  });

  describe('idempotency', () => {
    it('returns the same transfer and charges once for the same key and body', async () => {
      const first = await api('/transfers', { method: 'POST', body: transfer(), key: 'same' });
      const second = await api('/transfers', { method: 'POST', body: transfer(), key: 'same' });

      expect(second.status).toBe(201);
      expect(second.body.id).toBe(first.body.id);

      const accounts = await api('/accounts');
      const savings = accounts.body.accounts.find((account) => account.id === 'a-001');
      expect(savings.balance).toBe('2250000');

      const { body } = await api('/accounts/a-001/transactions');
      expect(
        body.transactions.filter((entry) => entry.reference === first.body.reference),
      ).toHaveLength(1);
    });

    it('rejects a reused key with a different body', async () => {
      await api('/transfers', { method: 'POST', body: transfer(), key: 'conflict' });
      const { status, body } = await api('/transfers', {
        method: 'POST',
        body: transfer({ amount: '200000' }),
        key: 'conflict',
      });

      expect(status).toBe(409);
      expect(body).toEqual({ code: 'idempotency-conflict' });
    });
  });

  describe('effect on balances and movements', () => {
    it('reflects the transfer in the accounts and the movements', async () => {
      const { body: created } = await api('/transfers', {
        method: 'POST',
        body: transfer(),
        key: 'reflect',
      });

      const accounts = await api('/accounts');
      expect(accounts.body.accounts.find((account) => account.id === 'a-001').balance).toBe(
        '2250000',
      );

      const { body } = await api('/accounts/a-001/transactions');
      expect(body.transactions[0]).toMatchObject({
        description: 'Transferencia a Café La Esquina',
        amount: '-100000',
        category: 'transfer',
        status: 'completed',
        reference: created.reference,
      });
    });

    it('credits an own destination and adds both movements', async () => {
      await api('/transfers', {
        method: 'POST',
        body: transfer({ destination: { type: 'own', id: 'a-002' } }),
        key: 'own',
      });

      const accounts = await api('/accounts');
      expect(accounts.body.accounts.find((account) => account.id === 'a-001').balance).toBe(
        '2250000',
      );
      expect(accounts.body.accounts.find((account) => account.id === 'a-002').balance).toBe(
        '990000',
      );

      const destination = await api('/accounts/a-002/transactions');
      expect(destination.body.transactions[0].amount).toBe('100000');
    });

    it('is undone by resetAccountsState', async () => {
      await api('/transfers', { method: 'POST', body: transfer(), key: 'reset' });
      resetAccountsState({ now: FIXED_DAY });

      const accounts = await api('/accounts');
      expect(accounts.body.accounts.find((account) => account.id === 'a-001').balance).toBe(
        '2350000',
      );
    });
  });

  describe('lost response', () => {
    it('processes the first request but fails the response, then a retry with the same key does not duplicate', async () => {
      setScenario('transfer-lost-response');

      await expect(
        api('/transfers', { method: 'POST', body: transfer(), key: 'lost' }),
      ).rejects.toBeInstanceOf(Error);

      setScenario('default');
      const retry = await api('/transfers', { method: 'POST', body: transfer(), key: 'lost' });

      expect(retry.status).toBe(201);
      const { body } = await api('/accounts/a-001/transactions');
      expect(
        body.transactions.filter((entry) => entry.reference === retry.body.reference),
      ).toHaveLength(1);
      const accounts = await api('/accounts');
      expect(accounts.body.accounts.find((account) => account.id === 'a-001').balance).toBe(
        '2250000',
      );
    });
  });

  describe('managers', () => {
    it('sends the idempotency key and invalidates the caches after success', async () => {
      const requestImpl = vi.fn(async () => ({
        id: 'TRF-1',
        reference: 'TRF-1',
        status: 'completed',
        amount: '100000',
        createdAt: '2026-03-15T12:00:00.000Z',
        source: { name: 'A', number: '•••• 1001' },
        destination: { name: 'B', number: '•••• 2002' },
        note: '',
      }));
      const accounts = { invalidate: vi.fn() };
      const transactions = { invalidate: vi.fn() };
      const manager = createTransfersManager({ requestImpl, accounts, transactions });

      await manager.create(
        {
          sourceAccountId: 'a-001',
          destination: { type: 'beneficiary', id: 'b-001' },
          amount: '100000',
        },
        { idempotencyKey: 'key-1' },
      );

      expect(requestImpl).toHaveBeenCalledWith(
        'transfers',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Idempotency-Key': 'key-1' },
        }),
      );
      expect(accounts.invalidate).toHaveBeenCalledOnce();
      expect(transactions.invalidate).toHaveBeenCalledOnce();
    });

    it('keeps the business code in the error', async () => {
      const manager = createTransfersManager({
        requestImpl: vi.fn(async () => {
          throw new DataError('client-error', { status: 422, serverCode: 'insufficient-funds' });
        }),
        accounts: { invalidate: vi.fn() },
        transactions: { invalidate: vi.fn() },
      });

      await expect(
        manager.create(
          { sourceAccountId: 'a-001', destination: { type: 'own', id: 'a-002' }, amount: '1' },
          { idempotencyKey: 'k' },
        ),
      ).rejects.toMatchObject({ serverCode: 'insufficient-funds' });
    });

    it('normalizes beneficiaries and caches the list', async () => {
      const requestImpl = vi.fn(async () => ({
        beneficiaries: [
          {
            id: 'b-001',
            name: 'Café',
            bank: 'Banco',
            accountNumber: '9999000077771001',
            blocked: false,
          },
        ],
      }));
      const manager = createBeneficiariesManager({ requestImpl });

      await expect(manager.list()).resolves.toEqual([
        {
          id: 'b-001',
          name: 'Café',
          bank: 'Banco',
          accountNumber: '9999000077771001',
          blocked: false,
        },
      ]);
      await manager.list();
      expect(requestImpl).toHaveBeenCalledOnce();
    });
  });
});
