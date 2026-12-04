/** @type {Set<() => void>} */
const clearables = new Set();

/**
 * Registers a data manager cleanup. Session end runs every registered cleanup
 * without waiting for channel publication.
 *
 * @param {() => void} clear
 * @returns {() => void} Unregister function.
 */
export function registerClearable(clear) {
  clearables.add(clear);
  return () => clearables.delete(clear);
}

/**
 * Runs every registered cleanup, isolating failures.
 *
 * @returns {void}
 */
export function clearRegistered() {
  for (const clear of [...clearables]) {
    try {
      clear();
    } catch (error) {
      console.warn('[cells-wallet] A data manager could not be cleared.', error);
    }
  }
}

/**
 * Forgets registered cleanups; used by tests.
 *
 * @returns {void}
 */
export function resetRegistry() {
  clearables.clear();
}
