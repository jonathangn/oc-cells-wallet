import { clearRegistered } from './registry.js';
import { getSessionItem, removeSessionItem, setSessionItem } from './storage.js';

export const SESSION_CHANNEL = 'ch-session';
export const SESSION_KEY = 'cw:session';
const MAX_TIMEOUT = 2_147_483_647;

/** @type {{authenticated: boolean, user: {id: string, name: string}|null, expiresAt: number|null}} */
let state = { authenticated: false, user: null, expiresAt: null };
/** @type {string|null} */
let accessToken = null;
/** @type {ReturnType<typeof setTimeout>|null} */
let timer = null;
/** @type {Set<(state: ReturnType<typeof getState>, reason: string) => void>} */
const endListeners = new Set();
/** @type {Set<(state: ReturnType<typeof getState>) => void>} */
const stateListeners = new Set();
let expired = false;

/**
 * Returns a copy of the public session state. The token never leaves this module.
 *
 * @returns {{authenticated: boolean, user: {id: string, name: string}|null, expiresAt: number|null}}
 */
export function getState() {
  return {
    authenticated: state.authenticated,
    user: state.user ? { ...state.user } : null,
    expiresAt: state.expiresAt,
  };
}

/**
 * Returns the token only while the session is valid.
 *
 * @returns {string|null}
 */
export function getAccessToken() {
  return state.authenticated && state.expiresAt && state.expiresAt > Date.now()
    ? accessToken
    : null;
}

function notify() {
  const snapshot = getState();
  for (const listener of [...stateListeners]) {
    listener(snapshot);
  }
}

function clearTimer() {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
}

function scheduleExpiry() {
  clearTimer();
  if (!state.authenticated || !state.expiresAt) {
    return;
  }
  const remaining = state.expiresAt - Date.now();
  if (remaining <= 0) {
    end('expired');
    return;
  }
  timer = setTimeout(
    () => {
      if (state.authenticated && state.expiresAt && state.expiresAt <= Date.now()) {
        end('expired');
      } else {
        scheduleExpiry();
      }
    },
    Math.min(remaining, MAX_TIMEOUT),
  );
}

function persist() {
  setSessionItem(
    SESSION_KEY,
    JSON.stringify({
      user: state.user,
      expiresAt: state.expiresAt,
      accessToken,
    }),
  );
}

/**
 * Starts an authenticated session, persists it for this tab and schedules expiry.
 *
 * @param {{user: {id: string, name: string}, accessToken: string, expiresInSeconds: number}} session
 * @returns {ReturnType<typeof getState>}
 */
export function start({ user, accessToken: token, expiresInSeconds }) {
  clearTimer();
  expired = false;
  state = {
    authenticated: true,
    user: { id: user.id, name: user.name },
    expiresAt: Date.now() + expiresInSeconds * 1000,
  };
  accessToken = token;
  persist();
  scheduleExpiry();
  notify();
  return getState();
}

/**
 * Restores a valid session from session storage. Invalid or expired data is
 * discarded; the token is never restored without its expiry.
 *
 * @returns {boolean} Whether a session was restored.
 */
export function restore() {
  const raw = getSessionItem(SESSION_KEY);
  if (!raw) {
    return false;
  }

  try {
    const stored = JSON.parse(raw);
    const valid =
      stored &&
      typeof stored.accessToken === 'string' &&
      typeof stored.expiresAt === 'number' &&
      stored.expiresAt > Date.now() &&
      stored.user?.id &&
      stored.user?.name;

    if (!valid) {
      removeSessionItem(SESSION_KEY);
      return false;
    }

    clearTimer();
    expired = false;
    accessToken = stored.accessToken;
    state = {
      authenticated: true,
      user: { id: stored.user.id, name: stored.user.name },
      expiresAt: stored.expiresAt,
    };
    scheduleExpiry();
    notify();
    return true;
  } catch {
    removeSessionItem(SESSION_KEY);
    return false;
  }
}

/**
 * Checks the session before navigation or a request.
 *
 * @returns {boolean} Whether the session is still valid.
 */
export function isValid() {
  if (!state.authenticated) {
    return false;
  }
  if (!state.expiresAt || state.expiresAt <= Date.now()) {
    end('expired', { notifyEnd: false });
    return false;
  }
  return true;
}

/**
 * Ends the session locally: clears memory, tab storage, data managers and the
 * timer, then notifies listeners. The API call is the caller's responsibility.
 *
 * @param {'logout'|'expired'} [reason]
 * @param {{notifyEnd?: boolean}} [options]
 * @returns {void}
 */
export function end(reason = 'logout', { notifyEnd = true } = {}) {
  const wasAuthenticated = state.authenticated;
  clearTimer();
  expired = reason === 'expired';
  state = { authenticated: false, user: null, expiresAt: null };
  accessToken = null;
  removeSessionItem(SESSION_KEY);
  clearRegistered();
  notify();
  if (notifyEnd && wasAuthenticated) {
    const snapshot = getState();
    for (const listener of [...endListeners]) {
      listener(snapshot, reason);
    }
  }
}

/**
 * Reports whether the last session ended because it expired.
 *
 * @returns {boolean}
 */
export function wasExpired() {
  return expired;
}

/**
 * Subscribes to session state changes and receives the current state immediately.
 *
 * @param {(state: ReturnType<typeof getState>) => void} listener
 * @returns {() => void} Unsubscribe function.
 */
export function subscribe(listener) {
  stateListeners.add(listener);
  listener(getState());
  return () => stateListeners.delete(listener);
}

/**
 * Registers a callback for session endings (expiry or logout).
 *
 * @param {(state: ReturnType<typeof getState>, reason: string) => void} listener
 * @returns {() => void} Unsubscribe function.
 */
export function onEnd(listener) {
  endListeners.add(listener);
  return () => endListeners.delete(listener);
}

/**
 * Clears the session module; used by tests. It can keep or remove tab storage.
 *
 * @param {{clearStorage?: boolean}} [options]
 * @returns {void}
 */
export function resetSession({ clearStorage = true } = {}) {
  clearTimer();
  expired = false;
  state = { authenticated: false, user: null, expiresAt: null };
  accessToken = null;
  stateListeners.clear();
  endListeners.clear();
  if (clearStorage) {
    removeSessionItem(SESSION_KEY);
  }
}
