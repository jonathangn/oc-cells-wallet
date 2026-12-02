import { beforeEach, describe, expect, it } from 'vitest';
import { getMockState, resetMockState } from './index.js';

describe('fixtures', () => {
  beforeEach(() => {
    resetMockState();
  });

  it('is reproducible across resets', () => {
    const first = getMockState();
    resetMockState();
    const second = getMockState();

    expect(second).toEqual(first);
  });

  it('contains fictional account numbers only', () => {
    const { accounts } = getMockState();

    expect(accounts.length).toBeGreaterThan(0);
    for (const account of accounts) {
      expect(account.number).toMatch(/^9999\d{12}$/);
    }
  });

  it('contains people, accounts and movements', () => {
    const state = getMockState();

    expect(state.people.length).toBeGreaterThan(0);
    expect(state.movements.length).toBeGreaterThan(0);
    expect(state.movements[0]).toHaveProperty('accountId');
  });
});
