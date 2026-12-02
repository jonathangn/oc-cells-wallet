const memory = new Map();

function localStore() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Reads a value, falling back to the in-memory copy when storage throws or is absent.
 *
 * @param {string} key
 * @returns {string|null}
 */
export function getItem(key) {
  try {
    const value = localStore()?.getItem(key);
    if (value !== null && value !== undefined) {
      return value;
    }
  } catch {
    // Storage can throw in private mode or when blocked by policy.
  }
  return memory.get(key) ?? null;
}

/**
 * Stores a value in local storage and in memory.
 *
 * @param {string} key
 * @param {string} value
 * @returns {void}
 */
export function setItem(key, value) {
  memory.set(key, value);
  try {
    localStore()?.setItem(key, value);
  } catch {
    // Keep the in-memory value for this session.
  }
}

/**
 * Removes a value from local storage and memory.
 *
 * @param {string} key
 * @returns {void}
 */
export function removeItem(key) {
  memory.delete(key);
  try {
    localStore()?.removeItem(key);
  } catch {
    // Nothing else to clean up.
  }
}

/**
 * Clears the in-memory fallback, used by tests.
 *
 * @returns {void}
 */
export function clearMemory() {
  memory.clear();
}
