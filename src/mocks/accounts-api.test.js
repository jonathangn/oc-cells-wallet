// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { accountsManager } from '../data/accounts-manager.js';
import { transactionsManager } from '../data/transactions-manager.js';
import { setAuthHooks } from '../data/http-client.js';
import { resetAccountsState } from './accounts-store.js';
import { server } from './node.js';
import { resetScenario, setLatencyOverride, setScenario } from './scenarios.js';

/**
 * Calls the simulated API directly so the contracts can be asserted without the
 * data managers.
 *
 * @param {string} path
 * @param {{token?: string|null, method?: string, body?: unknown}} [options]
 * @returns {Promise<{status: number, body: Record<string, unknown>|null}>}
 */
async function api(path, { token = validToken('p-001'), method = 'GET', body } = {}) {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(`http://localhost/api/v1${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

const FIXED_DAY = () => new Date('2026-03-15T12:00:00Z');

/**
 * Builds a token in the format the simulator accepts: mock.<userId>.<expiresAt>.<seq>.
 *
 * @param {string} userId
 * @returns {string}
 */
function validToken(userId) {
  return `mock.${userId}.${Date.now() + 900_000}.1`;
}

describe('accounts API', () => {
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
    setAuthHooks({ getToken: () => validToken('p-001') });
    accountsManager.invalidate();
    transactionsManager.invalidate();
  });

  describe('GET /accounts', () => {
    it('returns the three demo accounts of the authenticated person', async () => {
      const { status, body } = await api('/accounts');

      expect(status).toBe(200);
      expect(body.accounts).toHaveLength(3);
      expect(body.accounts.map((account) => account.type).sort()).toEqual([
        'checking',
        'credit-card',
        'savings',
      ]);
      for (const account of body.accounts) {
        expect(account).toEqual({
          id: expect.any(String),
          name: expect.any(String),
          type: expect.any(String),
          number: expect.stringMatching(/^9999\d{12}$/),
          balance: expect.stringMatching(/^\d+$/),
          currency: 'COP',
        });
      }
    });

    it('rejects a request without a token', async () => {
      const { status, body } = await api('/accounts', { token: null });

      expect(status).toBe(401);
      expect(body).toEqual({ code: 'unauthorized' });
    });

    it('returns an empty list under the empty scenario', async () => {
      setScenario('empty');

      const { status, body } = await api('/accounts');

      expect(status).toBe(200);
      expect(body.accounts).toEqual([]);
    });

    it('fails with 500 under the server-error scenario', async () => {
      setScenario('server-error');

      const { status, body } = await api('/accounts');

      expect(status).toBe(500);
      expect(body).toEqual({ code: 'server-error' });
    });

    it('answers under the slow scenario after the longer latency', async () => {
      setScenario('slow');
      setLatencyOverride(20);
      const started = Date.now();

      const { status, body } = await api('/accounts');

      expect(status).toBe(200);
      expect(body.accounts).toHaveLength(3);
      expect(Date.now() - started).toBeGreaterThanOrEqual(15);
    });
  });

  describe('GET /accounts/:id', () => {
    it('returns the requested account', async () => {
      const { status, body } = await api('/accounts/a-001');

      expect(status).toBe(200);
      expect(body.account).toMatchObject({ id: 'a-001', type: 'savings', currency: 'COP' });
    });

    it('returns 404 for an unknown account', async () => {
      const { status, body } = await api('/accounts/no-existe');

      expect(status).toBe(404);
      expect(body).toEqual({ code: 'not-found' });
    });

    it("does not expose another person's account", async () => {
      const { status, body } = await api('/accounts/a-003', {
        token: validToken('p-002'),
      });

      expect(status).toBe(404);
      expect(body).toEqual({ code: 'not-found' });
    });

    it('rejects a request without a token', async () => {
      const { status } = await api('/accounts/a-001', { token: null });

      expect(status).toBe(401);
    });
  });

  describe('GET /accounts/:id/transactions', () => {
    it('returns the movements ordered from newest to oldest', async () => {
      const { status, body } = await api('/accounts/a-001/transactions');

      expect(status).toBe(200);
      const dates = body.transactions.map((transaction) => new Date(transaction.date).getTime());
      expect(dates).toEqual([...dates].sort((a, b) => b - a));
    });

    it('honours limit=5', async () => {
      const { body } = await api('/accounts/a-001/transactions?limit=5');

      expect(body.transactions).toHaveLength(5);
    });

    it('caps an excessive limit at 50', async () => {
      const { body } = await api('/accounts/a-001/transactions?limit=500');

      expect(body.transactions.length).toBeLessThanOrEqual(50);
    });

    it('defaults to 20 movements', async () => {
      const { body } = await api('/accounts/a-001/transactions');
      const { body: five } = await api('/accounts/a-001/transactions?limit=5');

      expect(body.transactions.length).toBeLessThanOrEqual(20);
      expect(five.transactions.length).toBeLessThanOrEqual(body.transactions.length);
    });

    it('shapes each movement with the documented fields', async () => {
      const { body } = await api('/accounts/a-001/transactions?limit=1');

      expect(body.transactions[0]).toEqual({
        id: expect.any(String),
        description: expect.any(String),
        amount: expect.stringMatching(/^-?\d+$/),
        date: expect.any(String),
        status: expect.stringMatching(/^(completed|pending|failed)$/),
        category: expect.any(String),
        reference: expect.any(String),
      });
    });

    it('includes a movement from today and one from yesterday', async () => {
      const { body } = await api('/accounts/a-001/transactions');
      const days = new Set(
        body.transactions.map((transaction) => new Date(transaction.date).getDate()),
      );

      expect(days.has(15)).toBe(true);
      expect(days.has(14)).toBe(true);
    });

    it('returns 404 for an unknown account', async () => {
      const { status, body } = await api('/accounts/no-existe/transactions');

      expect(status).toBe(404);
      expect(body).toEqual({ code: 'not-found' });
    });

    it('rejects a request without a token', async () => {
      const { status } = await api('/accounts/a-001/transactions', { token: null });

      expect(status).toBe(401);
    });
  });
});
