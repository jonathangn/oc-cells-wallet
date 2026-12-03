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
 * Wires the intercepted-navigation channel to a confirmation dialog.
 *
 * When the person confirms, the guard is released and the app navigates to the
 * original destination; when they stay, nothing else happens.
 *
 * Nothing restores the URL on "stay", and that is deliberate: an E2E test drives
 * the browser's back button with a draft and shows the hash never changes
 * (`#!/transfer` before and after, `history.replaceState` never called), because
 * cancelling the navigation also cancels the hash change. The former
 * `history.replaceState` patch was dead code and is gone; "Atrás con datos
 * pendientes" now guards that behaviour.
 *
 * The caller subscribes to `INTERCEPTED_NAVIGATION_CHANNEL` with the returned
 * handler; this factory keeps only the decision and the navigation so the page
 * does not repeat them.
 *
 * @param {{
 *   pageName: string,
 *   confirm: (navigation: {to: {page: string, params?: Record<string, string>}}) => Promise<boolean>,
 *   navigateImpl?: typeof navigate,
 * }} options
 * @returns {(payload: unknown) => Promise<void>} Handler, exported for tests.
 */
export function createLeaveConfirmation({ pageName, confirm, navigateImpl = navigate }) {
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
    }
  };
}
