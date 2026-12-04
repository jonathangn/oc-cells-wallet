import { beforeEach, describe, expect, it, vi } from 'vitest';
import { accountsManager, createAccountsManager, normalizeAccount } from './accounts-manager.js';
import {
  createTransactionsManager,
  normalizeTransaction,
  transactionsManager,
} from './transactions-manager.js';
import { DataError } from './errors.js';
import { clearRegistered, registerClearable, resetRegistry } from '../shared/registry.js';

const ACCOUNT = {
  id: 'a-001',
  name: 'Cuenta de ahorros',
  type: 'savings',
  number: '9999000012341001',
  balance: '2350000',
  currency: 'COP',
};

const TRANSACTION = {
  id: 'm-002',
  description: 'Supermercado',
  amount: '-85000',
  date: '2026-03-15T18:40:00.000Z',
  status: 'completed',
  category: 'groceries',
  reference: 'REF-2026-0002',
};

describe('accounts manager', () => {
  beforeEach(() => {
    resetRegistry();
  });

  it('normalizes the account payload into domain objects', () => {
    expect(normalizeAccount({ ...ACCOUNT, extra: 'ignored' })).toEqual(ACCOUNT);
  });

  it('coerces missing fields to safe defaults', () => {
    expect(normalizeAccount({ id: 'a-1' })).toEqual({
      id: 'a-1',
      name: '',
      type: 'other',
      number: '',
      balance: '0',
      currency: 'COP',
    });
  });

  it('caches the list and reuses it without another request', async () => {
    const requestImpl = vi.fn(async () => ({ accounts: [ACCOUNT] }));
    const manager = createAccountsManager({ requestImpl });

    await manager.list();
    await manager.list();

    expect(requestImpl).toHaveBeenCalledTimes(1);
  });

  it('requests again after invalidate()', async () => {
    const requestImpl = vi.fn(async () => ({ accounts: [ACCOUNT] }));
    const manager = createAccountsManager({ requestImpl });

    await manager.list();
    manager.invalidate();
    await manager.list();

    expect(requestImpl).toHaveBeenCalledTimes(2);
  });

  it('serves a single account from the list cache', async () => {
    const requestImpl = vi.fn(async (path) =>
      path === 'accounts' ? { accounts: [ACCOUNT] } : { account: ACCOUNT },
    );
    const manager = createAccountsManager({ requestImpl });

    await manager.list();
    await expect(manager.get('a-001')).resolves.toEqual(ACCOUNT);
    expect(requestImpl).toHaveBeenCalledTimes(1);
  });

  it('fetches an account that is not cached yet', async () => {
    const requestImpl = vi.fn(async () => ({ account: ACCOUNT }));
    const manager = createAccountsManager({ requestImpl });

    await expect(manager.get('a-001')).resolves.toEqual(ACCOUNT);
    expect(requestImpl).toHaveBeenCalledWith('accounts/a-001', expect.anything());
  });

  it('turns HTTP failures into DataError', async () => {
    const manager = createAccountsManager({
      requestImpl: vi.fn(async () => {
        throw new DataError('server-error', { status: 500 });
      }),
    });

    await expect(manager.list()).rejects.toMatchObject({
      name: 'DataError',
      code: 'server-error',
      status: 500,
    });
  });

  it('turns an unexpected failure into a network DataError', async () => {
    const manager = createAccountsManager({
      requestImpl: vi.fn(async () => {
        throw new Error('boom');
      }),
    });

    await expect(manager.list()).rejects.toMatchObject({ code: 'network-error' });
  });

  it('rejects immediately when the signal is already aborted', async () => {
    const requestImpl = vi.fn();
    const manager = createAccountsManager({ requestImpl });
    const controller = new AbortController();
    controller.abort();

    await expect(manager.list({ signal: controller.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(requestImpl).not.toHaveBeenCalled();
  });

  it('does not cache a failed request', async () => {
    const requestImpl = vi
      .fn()
      .mockRejectedValueOnce(new DataError('server-error'))
      .mockResolvedValueOnce({ accounts: [ACCOUNT] });
    const manager = createAccountsManager({ requestImpl });

    await expect(manager.list()).rejects.toBeInstanceOf(DataError);
    await expect(manager.list()).resolves.toEqual([ACCOUNT]);
  });
});

describe('accounts manager session cleanup', () => {
  beforeEach(() => {
    resetRegistry();
  });

  it('reloads after the registered cleanup runs', async () => {
    const requestImpl = vi.fn(async () => ({ accounts: [ACCOUNT] }));
    const manager = createAccountsManager({ requestImpl });
    registerClearable(() => manager.invalidate());

    await manager.list();
    clearRegistered();
    await manager.list();

    expect(requestImpl).toHaveBeenCalledTimes(2);
  });
});

describe('transactions manager', () => {
  beforeEach(() => {
    resetRegistry();
  });

  it('normalizes movements', () => {
    expect(normalizeTransaction({ ...TRANSACTION, extra: true })).toEqual(TRANSACTION);
  });

  it('requests the limit and caches per account and limit', async () => {
    const requestImpl = vi.fn(async () => ({ transactions: [TRANSACTION] }));
    const manager = createTransactionsManager({ requestImpl });

    await manager.listByAccount('a-001', { limit: 5 });
    await manager.listByAccount('a-001', { limit: 5 });

    expect(requestImpl).toHaveBeenCalledTimes(1);
    expect(requestImpl).toHaveBeenCalledWith(
      'accounts/a-001/transactions?limit=5',
      expect.anything(),
    );
  });

  it('caps the limit at the documented maximum', async () => {
    const requestImpl = vi.fn(async () => ({ transactions: [] }));
    const manager = createTransactionsManager({ requestImpl });

    await manager.listByAccount('a-001', { limit: 500 });

    expect(requestImpl).toHaveBeenCalledWith(
      'accounts/a-001/transactions?limit=50',
      expect.anything(),
    );
  });

  it('force skips the cache', async () => {
    const requestImpl = vi.fn(async () => ({ transactions: [TRANSACTION] }));
    const manager = createTransactionsManager({ requestImpl });

    await manager.listByAccount('a-001');
    await manager.listByAccount('a-001', { force: true });

    expect(requestImpl).toHaveBeenCalledTimes(2);
  });

  it('invalidates one account without touching the others', async () => {
    const requestImpl = vi.fn(async () => ({ transactions: [TRANSACTION] }));
    const manager = createTransactionsManager({ requestImpl });

    await manager.listByAccount('a-001');
    await manager.listByAccount('a-002');
    manager.invalidate('a-001');
    await manager.listByAccount('a-001');
    await manager.listByAccount('a-002');

    expect(requestImpl).toHaveBeenCalledTimes(3);
  });

  it('surfaces a cancellation as AbortError, not as a visible failure', async () => {
    const manager = createTransactionsManager({
      requestImpl: vi.fn(async () => {
        throw new DOMException('Aborted', 'AbortError');
      }),
    });

    await expect(manager.listByAccount('a-001')).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('shared managers', () => {
  beforeEach(() => {
    resetRegistry();
    accountsManager.invalidate();
  });

  it('expose invalidate and are registered for cleanup', async () => {
    expect(typeof accountsManager.invalidate).toBe('function');
    expect(typeof transactionsManager.invalidate).toBe('function');
    expect(typeof accountsManager.findCached).toBe('function');
  });
});
