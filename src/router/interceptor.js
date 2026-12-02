import { isPrivateRoute, redirectPathFromNavigation } from '../shared/route-access.js';

/**
 * Creates the Open Cells navigation interceptor. It reads the session module
 * synchronously so the first navigation cannot race a channel subscription.
 *
 * @param {{
 *   session: {
 *     isValid: () => boolean,
 *     wasExpired: () => boolean,
 *   },
 * }} options
 * @returns {(navigation: {to?: {page?: string, path?: string, params?: Record<string, string|number>}}) => {intercept: boolean, redirect?: {page: string, params?: Record<string, string>}}}
 */
export function createAuthInterceptor({ session }) {
  return function authInterceptor(navigation) {
    const target = navigation?.to?.page;
    if (!target) {
      return { intercept: false };
    }

    const authenticated = session.isValid();

    if (!isPrivateRoute(target)) {
      if (target === 'login' && authenticated) {
        return { intercept: true, redirect: { page: 'home' } };
      }
      return { intercept: false };
    }

    if (authenticated) {
      return { intercept: false };
    }

    const params = { redirect: redirectPathFromNavigation(navigation.to) };
    if (session.wasExpired()) {
      params.expired = '1';
    }
    return { intercept: true, redirect: { page: 'login', params } };
  };
}
