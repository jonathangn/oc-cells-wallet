const memory = new Map();
const sessionMemory = new Map();

function localStore() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function sessionStore() {
  try {
    return globalThis.sessionStorage ?? null;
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

/**
 * Reads a value from session storage, falling back to memory.
 *
 * @param {string} key
 * @returns {string|null}
 */
export function getSessionItem(key) {
  try {
    const value = sessionStore()?.getItem(key);
    if (value !== null && value !== undefined) {
      return value;
    }
  } catch {
    // Session storage can be blocked; the memory copy is still valid.
  }
  return sessionMemory.get(key) ?? null;
}

/**
 * Stores a value in session storage and in memory.
 *
 * @param {string} key
 * @param {string} value
 * @returns {void}
 */
export function setSessionItem(key, value) {
  sessionMemory.set(key, value);
  try {
    sessionStore()?.setItem(key, value);
  } catch {
    // Keep the in-memory value for this visit.
  }
}

/**
 * Removes a value from session storage and memory.
 *
 * @param {string} key
 * @returns {void}
 */
export function removeSessionItem(key) {
  sessionMemory.delete(key);
  try {
    sessionStore()?.removeItem(key);
  } catch {
    // Nothing else to clean up.
  }
}

/**
 * Clears the session-storage memory fallback, used by tests.
 *
 * @returns {void}
 */
export function clearSessionMemory() {
  sessionMemory.clear();
}
