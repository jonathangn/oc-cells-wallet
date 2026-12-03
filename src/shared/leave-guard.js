/**
 * Registry of exit guards for pages with unsent data.
 *
 * A page registers itself while it holds data that was not submitted. The
 * navigation interceptor consults this registry before leaving that page and
 * cancels the navigation, which Open Cells then reports on the
 * `__oc_intercepted_navigation` channel. The page decides whether to ask for
 * confirmation and calls `release()` to allow the exit.
 *
 * A `beforeunload` listener is registered only while at least one guard is
 * active, so reloading or closing a tab with unsent data asks the browser to
 * confirm. The browser owns that message; it cannot be customised.
 */

/** @type {Map<string, {isDirty: () => boolean}>} */
const guards = new Map();

const BEFORE_UNLOAD_HANDLER = (event) => {
  if (!hasDirtyGuard()) {
    return;
  }
  event.preventDefault();
  // Required by older browsers to show their confirmation dialog.
  event.returnValue = '';
};

/**
 * Registers or updates the guard of a page.
 *
 * @param {string} pageName
 * @param {() => boolean} isDirty
 * @returns {void}
 */
export function setLeaveGuard(pageName, isDirty) {
  guards.set(pageName, { isDirty });
  if (!guards.size) {
    return;
  }
  globalThis.addEventListener?.('beforeunload', BEFORE_UNLOAD_HANDLER);
}

/**
 * Removes the guard of a page and the listener when none is left.
 *
 * @param {string} pageName
 * @returns {void}
 */
export function clearLeaveGuard(pageName) {
  guards.delete(pageName);
  if (guards.size === 0) {
    globalThis.removeEventListener?.('beforeunload', BEFORE_UNLOAD_HANDLER);
  }
}

/**
 * Allows the exit of a page by dropping its guard.
 *
 * @param {string} pageName
 * @returns {void}
 */
export function release(pageName) {
  clearLeaveGuard(pageName);
}

/**
 * Whether leaving a page must be cancelled.
 *
 * A page without a registered guard is free to leave; a registered guard that
 * reports no dirty data is free too.
 *
 * @param {string|undefined|null} pageName
 * @returns {boolean}
 */
export function check(pageName) {
  if (!pageName) {
    return false;
  }
  const guard = guards.get(pageName);
  return guard ? guard.isDirty() : false;
}

/**
 * Whether any active guard holds unsent data.
 *
 * @returns {boolean}
 */
export function hasDirtyGuard() {
  return [...guards.values()].some((guard) => guard.isDirty());
}

/**
 * Number of registered guards; used by tests and diagnostics.
 *
 * @returns {number}
 */
export function size() {
  return guards.size;
}

/**
 * Forgets every guard and removes the listener; used by tests.
 *
 * @returns {void}
 */
export function resetLeaveGuards() {
  guards.clear();
  globalThis.removeEventListener?.('beforeunload', BEFORE_UNLOAD_HANDLER);
}
