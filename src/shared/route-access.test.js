import { describe, expect, it } from 'vitest';
import {
  isPrivateRoute,
  isValidRedirect,
  matchPattern,
  privatePatterns,
  PUBLIC_ROUTES,
  redirectPathFromNavigation,
  resolveRedirect,
} from './route-access.js';

const ROUTES = [
  { name: 'home', path: '/' },
  { name: 'login', path: '/login' },
  { name: 'not-found', path: '/not-found', notFound: true },
  { name: 'account-detail', path: '/accounts/:accountId' },
];

const PATTERNS = privatePatterns(ROUTES);

describe('route access', () => {
  it('treats everything except login and not-found as private', () => {
    expect(PUBLIC_ROUTES).toEqual(['login', 'not-found']);
    expect(isPrivateRoute('home')).toBe(true);
    expect(isPrivateRoute('account-detail')).toBe(true);
    expect(isPrivateRoute('login')).toBe(false);
    expect(isPrivateRoute('not-found')).toBe(false);
    expect(PATTERNS).toEqual(['/', '/accounts/:accountId']);
  });

  it('matches paths with parameters', () => {
    expect(matchPattern('/accounts/abc', '/accounts/:accountId')).toEqual({
      accountId: 'abc',
    });
    expect(matchPattern('/accounts', '/accounts/:accountId')).toBeNull();
  });

  it('accepts internal redirects to registered private routes', () => {
    expect(isValidRedirect('/', PATTERNS)).toBe(true);
    expect(isValidRedirect('/accounts/abc', PATTERNS)).toBe(true);
    expect(isValidRedirect('/accounts/abc?tab=details', PATTERNS)).toBe(true);
  });

  it('rejects external, unknown and malformed redirects', () => {
    expect(isValidRedirect('https://evil.example', PATTERNS)).toBe(false);
    expect(isValidRedirect('//evil.example', PATTERNS)).toBe(false);
    expect(isValidRedirect('\\\\evil.example', PATTERNS)).toBe(false);
    expect(isValidRedirect('/login', PATTERNS)).toBe(false);
    expect(isValidRedirect('/accounts/abc/../login', PATTERNS)).toBe(false);
    expect(isValidRedirect('/accounts/%E0%A4%A', PATTERNS)).toBe(false);
  });

  it('resolves a redirect to a route name and parameters', () => {
    expect(resolveRedirect('/accounts/abc?tab=details', ROUTES)).toEqual({
      page: 'account-detail',
      params: { accountId: 'abc', tab: 'details' },
    });
    expect(resolveRedirect('https://evil.example', ROUTES)).toBeNull();
    expect(resolveRedirect('/unknown', ROUTES)).toBeNull();
  });

  it('builds the redirect path from a navigation destination', () => {
    expect(redirectPathFromNavigation({ path: '/' })).toBe('/');
    expect(
      redirectPathFromNavigation({
        path: '/accounts/:accountId',
        params: { accountId: 'abc', tab: 'details' },
      }),
    ).toBe('/accounts/abc?tab=details');
  });
});
