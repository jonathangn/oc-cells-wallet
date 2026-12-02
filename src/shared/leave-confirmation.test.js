import { describe, expect, it, vi } from 'vitest';
import {
  createLeaveConfirmation,
  INTERCEPTED_NAVIGATION_CHANNEL,
  readInterceptedNavigation,
  restoreHash,
} from './leave-confirmation.js';

const PAYLOAD = {
  value: {
    from: { page: 'transfer', params: {} },
    to: { page: 'home', params: {} },
  },
};

/**
 * @param {{confirmed: boolean, hash?: string}} options
 * @returns {Record<string, ReturnType<typeof vi.fn>>}
 */
function setup({ confirmed, hash = '#!/transfer' }) {
  const navigateImpl = vi.fn();
  const restore = vi.fn();
  return {
    navigateImpl,
    restore,
    handler: createLeaveConfirmation({
      pageName: 'transfer',
      currentHash: () => hash,
      confirm: vi.fn(async () => confirmed),
      navigateImpl,
      restore,
    }),
  };
}

describe('leave confirmation', () => {
  it('uses the documented private channel name', () => {
    expect(INTERCEPTED_NAVIGATION_CHANNEL).toBe('__oc_intercepted_navigation');
  });

  it('reads the navigation out of the event wrapper', () => {
    expect(readInterceptedNavigation(PAYLOAD)).toEqual({
      from: { page: 'transfer', params: {} },
      to: { page: 'home', params: {} },
    });
  });

  it('reads a plain value too', () => {
    expect(readInterceptedNavigation(PAYLOAD.value)?.to.page).toBe('home');
  });

  it('ignores payloads without a destination', () => {
    expect(readInterceptedNavigation(null)).toBeNull();
    expect(readInterceptedNavigation({ value: {} })).toBeNull();
  });

  it('navigates to the original destination after confirming', async () => {
    const { handler, navigateImpl, restore } = setup({ confirmed: true });

    await handler(PAYLOAD);

    expect(navigateImpl).toHaveBeenCalledWith('home', {});
    expect(restore).not.toHaveBeenCalled();
  });

  it('restores the current URL when the person stays', async () => {
    const { handler, navigateImpl, restore } = setup({ confirmed: false, hash: '#!/home' });

    await handler(PAYLOAD);

    expect(navigateImpl).not.toHaveBeenCalled();
    expect(restore).toHaveBeenCalledWith('#!/home');
  });

  it('releases the guard before navigating so the exit is not intercepted again', async () => {
    const { setLeaveGuard, resetLeaveGuards, check } = await import('./leave-guard.js');
    resetLeaveGuards();
    setLeaveGuard('transfer', () => true);
    const navigateImpl = vi.fn(() => {
      // The interceptor would consult the guard here.
      expect(check('transfer')).toBe(false);
    });

    const handler = createLeaveConfirmation({
      pageName: 'transfer',
      currentHash: () => '#!/transfer',
      confirm: async () => true,
      navigateImpl,
      restore: vi.fn(),
    });
    await handler(PAYLOAD);

    expect(navigateImpl).toHaveBeenCalled();
    resetLeaveGuards();
  });

  it('restoreHash replaces the hash only when it differs', () => {
    const history = { replaceState: vi.fn() };

    restoreHash('#!/transfer', { history, location: { hash: '#!/transfer' } });
    expect(history.replaceState).not.toHaveBeenCalled();

    restoreHash('#!/transfer', { history, location: { hash: '#!/home' } });
    expect(history.replaceState).toHaveBeenCalledWith(null, '', '#!/transfer');
  });
});
