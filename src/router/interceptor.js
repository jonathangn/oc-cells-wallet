import { isPrivateRoute, redirectPathFromNavigation } from '../shared/route-access.js';
import { check as checkLeaveGuard } from '../shared/leave-guard.js';

/**
 * Creates the Open Cells navigation interceptor. It reads the session module
 * synchronously so the first navigation cannot race a channel subscription.
 *
 * Order matters: the session check wins over exit guards, so a finished session
 * always leaves a protected page and its guard is discarded, and a guard never
 * asks for confirmation when the person is being sent to login.
 *
 * @param {{
 *   session: {
 *     isValid: () => boolean,
 *     wasExpired: () => boolean,
 *   },
 *   leaveGuard?: {check: (pageName: string|undefined|null) => boolean},
 * }} options
 * @returns {(navigation: {
 *   from?: {page?: string, path?: string, params?: Record<string, string|number>},
 *   to?: {page?: string, path?: string, params?: Record<string, string|number>},
 * }) => {intercept: boolean, redirect?: {page: string, params?: Record<string, string>}}}
 */
export function createAuthInterceptor({ session, leaveGuard = { check: checkLeaveGuard } }) {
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
      // A page with unsent data cancels the navigation; Open Cells then
      // publishes it on `__oc_intercepted_navigation` for the page to confirm.
      if (leaveGuard.check(navigation?.from?.page)) {
        return { intercept: true };
      }
      return { intercept: false };
    }

    const params = { redirect: redirectPathFromNavigation(navigation.to) };
    if (session.wasExpired()) {
      params.expired = '1';
    }
    return { intercept: true, redirect: { page: 'login', params } };
  };
}
