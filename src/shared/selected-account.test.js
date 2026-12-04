import { describe, expect, it } from 'vitest';
import { resolveSelectedAccount, SELECTED_ACCOUNT_CHANNEL } from './selected-account.js';

const ACCOUNTS = [
  { id: 'a-001', name: 'Cuenta de ahorros' },
  { id: 'a-002', name: 'Cuenta corriente' },
];

describe('selected account', () => {
  it('uses the documented channel name', () => {
    expect(SELECTED_ACCOUNT_CHANNEL).toBe('ch-selected-account');
  });

  it('selects the first account when nothing was remembered', () => {
    expect(resolveSelectedAccount(null, ACCOUNTS)).toBe(ACCOUNTS[0]);
  });

  it('restores the remembered account when it still exists', () => {
    expect(resolveSelectedAccount({ accountId: 'a-002' }, ACCOUNTS)).toBe(ACCOUNTS[1]);
  });

  it('falls back to the first account when the remembered one is gone', () => {
    expect(resolveSelectedAccount({ accountId: 'a-999' }, ACCOUNTS)).toBe(ACCOUNTS[0]);
  });

  it('returns null when there are no accounts', () => {
    expect(resolveSelectedAccount({ accountId: 'a-001' }, [])).toBeNull();
  });

  it('supports a late subscription, where the remembered value arrives last', () => {
    const rememberedLate = { accountId: 'a-002' };

    expect(resolveSelectedAccount(rememberedLate, ACCOUNTS)).toBe(ACCOUNTS[1]);
  });
});
