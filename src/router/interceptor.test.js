import { describe, expect, it } from 'vitest';
import { createAuthInterceptor } from './interceptor.js';

const ROUTES = [
  { name: 'home', path: '/' },
  { name: 'login', path: '/login' },
  { name: 'not-found', path: '/not-found', notFound: true },
  { name: 'account-detail', path: '/accounts/:accountId' },
];

function session({ valid = false, expired = false } = {}) {
  return {
    isValid: () => valid,
    wasExpired: () => expired,
  };
}

describe('auth interceptor', () => {
  it('redirects a private route to login without a session and keeps the destination', () => {
    const intercept = createAuthInterceptor({ session: session() });

    expect(intercept({ to: { page: 'home', path: '/', params: {} } })).toEqual({
      intercept: true,
      redirect: { page: 'login', params: { redirect: '/' } },
    });
  });

  it('keeps route parameters in the redirect', () => {
    const intercept = createAuthInterceptor({ session: session() });

    expect(
      intercept({
        to: { page: 'account-detail', path: '/accounts/:accountId', params: { accountId: 'abc' } },
      }),
    ).toEqual({
      intercept: true,
      redirect: { page: 'login', params: { redirect: '/accounts/abc' } },
    });
  });

  it('allows private routes with a valid session', () => {
    const intercept = createAuthInterceptor({ session: session({ valid: true }) });

    expect(intercept({ to: { page: 'home', path: '/' } })).toEqual({ intercept: false });
  });

  it('redirects an authenticated person away from login', () => {
    const intercept = createAuthInterceptor({ session: session({ valid: true }) });

    expect(intercept({ to: { page: 'login', path: '/login' } })).toEqual({
      intercept: true,
      redirect: { page: 'home' },
    });
  });

  it('allows public routes without a session', () => {
    const intercept = createAuthInterceptor({ session: session() });

    expect(intercept({ to: { page: 'login', path: '/login' } })).toEqual({ intercept: false });
    expect(intercept({ to: { page: 'not-found', path: '/not-found' } })).toEqual({
      intercept: false,
    });
  });

  it('marks an expired session in the redirect', () => {
    const intercept = createAuthInterceptor({
      session: session({ valid: false, expired: true }),
      routes: ROUTES,
    });

    expect(intercept({ to: { page: 'home', path: '/' } })).toEqual({
      intercept: true,
      redirect: { page: 'login', params: { redirect: '/', expired: '1' } },
    });
  });
});
