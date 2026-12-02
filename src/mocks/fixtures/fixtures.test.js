import { beforeEach, describe, expect, it } from 'vitest';
import { getAccountsState, resetAccountsState } from '../accounts-store.js';
import { ACCOUNTS } from '../fixtures/accounts.js';
import { buildTransactions } from '../fixtures/transactions.js';

const FIXED_DAY = () => new Date('2026-03-15T12:00:00Z');

describe('accounts fixtures', () => {
  beforeEach(() => {
    resetAccountsState({ now: FIXED_DAY });
  });

  it('is reproducible across resets', () => {
    const first = getAccountsState();
    resetAccountsState({ now: FIXED_DAY });
    const second = getAccountsState();

    expect(second).toEqual(first);
  });

  it('offers savings, checking and credit card, all in COP', () => {
    const { accounts } = getAccountsState();

    expect(accounts.map((account) => account.type).sort()).toEqual([
      'checking',
      'credit-card',
      'savings',
    ]);
    for (const account of accounts) {
      expect(account.currency).toBe('COP');
    }
  });

  it('uses only fictional account numbers', () => {
    for (const account of ACCOUNTS) {
      expect(account.number).toMatch(/^9999\d{12}$/);
    }
  });

  it('keeps balances as decimal strings', () => {
    for (const account of ACCOUNTS) {
      expect(account.balance).toMatch(/^\d+$/);
    }
  });

  it('contains people, accounts and movements', () => {
    const state = getAccountsState();

    expect(state.accounts.length).toBeGreaterThan(0);
    expect(state.transactions.length).toBeGreaterThan(0);
    expect(state.transactions[0]).toHaveProperty('accountId');
  });
});

describe('transaction fixtures', () => {
  it('places movements on today and yesterday with a fixed clock', () => {
    const transactions = buildTransactions({ now: FIXED_DAY });
    const days = new Set(transactions.map((transaction) => new Date(transaction.date).getDate()));

    expect(days.has(15)).toBe(true);
    expect(days.has(14)).toBe(true);
  });

  it('does not hard-code calendar dates', () => {
    const march = buildTransactions({ now: FIXED_DAY });
    const december = buildTransactions({ now: () => new Date('2026-12-25T12:00:00Z') });

    expect(december.map((transaction) => transaction.date)).not.toEqual(
      march.map((transaction) => transaction.date),
    );
  });

  it('covers income, expenses, a pending movement and a failed one', () => {
    const transactions = buildTransactions({ now: FIXED_DAY });
    const amounts = transactions.map((transaction) => Number(transaction.amount));
    const statuses = new Set(transactions.map((transaction) => transaction.status));

    expect(amounts.some((amount) => amount > 0)).toBe(true);
    expect(amounts.some((amount) => amount < 0)).toBe(true);
    expect(statuses.has('pending')).toBe(true);
    expect(statuses.has('failed')).toBe(true);
  });

  it('expresses expense amounts as signed negative strings', () => {
    const transactions = buildTransactions({ now: FIXED_DAY });
    const supermarket = transactions.find(
      (transaction) => transaction.description === 'Supermercado',
    );

    expect(supermarket.amount).toBe('-85000');
  });
});
