import { navigate } from '@open-cells/core';
import { release } from './leave-guard.js';

/**
 * Channel Open Cells uses to report a navigation its interceptor cancelled. The
 * payload is `{ value: { from: { page, params }, to: { page, params } } }`.
 */
export const INTERCEPTED_NAVIGATION_CHANNEL = '__oc_intercepted_navigation';

/**
 * Reads the navigation out of the channel payload. Open Cells wraps it in an
 * event whose `detail.value` holds the navigation, and a plain value is accepted
 * too so the helper is testable without the framework.
 *
 * @param {unknown} payload
 * @returns {{from: {page?: string, params?: Record<string, string>}, to: {page?: string, params?: Record<string, string>}}|null}
 */
export function readInterceptedNavigation(payload) {
  if (!payload || typeof payload !== 'object') {
    return null;
  }
  const value = 'value' in payload ? payload.value : payload;
  const to = value?.to;
  if (!to?.page) {
    return null;
  }
  return { from: value.from ?? {}, to };
}

/**
 * Restores the URL of the current page after the browser changed the hash for a
 * cancelled navigation. The back button is the only case that leaves a wrong
 * hash, because a redirect-less interception simply cancels the navigation.
 *
 * @param {string} expectedHash For example `#!/transfer`.
 * @param {{history?: History, location?: Location}} [options]
 * @returns {void}
 */
export function restoreHash(
  expectedHash,
  { history = globalThis.history, location = globalThis.location } = {},
) {
  if (!expectedHash || !history || !location) {
    return;
  }
  if (location.hash !== expectedHash) {
    history.replaceState(null, '', expectedHash);
  }
}

/**
 * Wires the intercepted-navigation channel to a confirmation dialog.
 *
 * `onConfirm` decides whether the person may leave: when it resolves true, the
 * guard is released and the app navigates to the original destination; when it
 * resolves false, the URL is restored to the current page.
 *
 * The caller subscribes to `INTERCEPTED_NAVIGATION_CHANNEL` with the returned
 * handler; this factory keeps only the decision and the navigation so the page
 * does not repeat them.
 *
 * @param {{
 *   pageName: string,
 *   currentHash: () => string,
 *   confirm: (navigation: {to: {page: string, params?: Record<string, string>}}) => Promise<boolean>,
 *   navigateImpl?: typeof navigate,
 *   restore?: typeof restoreHash,
 * }} options
 * @returns {(payload: unknown) => Promise<void>} Handler, exported for tests.
 */
export function createLeaveConfirmation({
  pageName,
  currentHash,
  confirm,
  navigateImpl = navigate,
  restore = restoreHash,
}) {
  /**
   * @param {unknown} payload
   * @returns {Promise<void>}
   */
  return async function handleInterceptedNavigation(payload) {
    const navigation = readInterceptedNavigation(payload);
    if (!navigation) {
      return;
    }

    const confirmed = await confirm(navigation);
    if (confirmed) {
      release(pageName);
      navigateImpl(navigation.to.page, navigation.to.params ?? {});
      return;
    }

    restore(currentHash());
  };
}
