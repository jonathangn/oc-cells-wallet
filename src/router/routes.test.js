import { describe, expect, it, vi } from 'vitest';
import {
  PUBLIC_ROUTES,
  privatePatterns,
  redirectPathFromNavigation,
} from '../shared/route-access.js';
import { createRouteAction } from './lazy-route.js';
import { routes } from './routes.js';

describe('routes', () => {
  it('defines the home, login, account-detail and not-found routes', () => {
    const home = routes.find((route) => route.name === 'home');
    const login = routes.find((route) => route.name === 'login');
    const accountDetail = routes.find((route) => route.name === 'account-detail');
    const notFound = routes.find((route) => route.name === 'not-found');

    expect(home?.path).toBe('/');
    expect(login?.path).toBe('/login');
    expect(accountDetail?.path).toBe('/accounts/:accountId');
    expect(notFound?.path).toBe('/not-found');
    expect(notFound?.notFound).toBe(true);
    for (const route of [home, login, accountDetail]) {
      expect(typeof route?.action).toBe('function');
    }
  });

  it('keeps account-detail private and out of the public list', () => {
    expect(PUBLIC_ROUTES).not.toContain('account-detail');
    expect(privatePatterns(routes)).toContain('/accounts/:accountId');
  });

  it('builds the redirect path with the account parameter from the navigation', () => {
    expect(
      redirectPathFromNavigation({
        page: 'account-detail',
        path: '/accounts/:accountId',
        params: { accountId: 'a-001' },
      }),
    ).toBe('/accounts/a-001');
  });

  it('loads a page through its dynamic import', async () => {
    const loader = vi.fn(async () => ({}));
    const define = vi.fn();

    await createRouteAction('home', loader, { define })();

    expect(loader).toHaveBeenCalledOnce();
    expect(define).not.toHaveBeenCalled();
  });

  it('renders the error page when the import fails', async () => {
    const loader = vi.fn(async () => {
      throw new Error('chunk lost');
    });
    const define = vi.fn();
    const onError = vi.fn();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    await createRouteAction('home', loader, { define, onError })();

    expect(define).toHaveBeenCalledWith('home-page');
    expect(onError).toHaveBeenCalledOnce();
    consoleError.mockRestore();
  });
});
