import { getConfig } from '../config/app-config.js';
import { getItem, setItem } from '../shared/storage.js';

export const MOCK_KEY = 'cw:mock';
export const SCENARIOS = getConfig().mock.scenarios;

export const AUTH_TIMINGS = Object.freeze({
  default: Object.freeze({
    otpExpiresInSeconds: 120,
    resendAfterSeconds: 30,
    lockSeconds: 300,
    sessionSeconds: 900,
  }),
  'fast-timers': Object.freeze({
    otpExpiresInSeconds: 3,
    resendAfterSeconds: 2,
    lockSeconds: 3,
    sessionSeconds: 5,
  }),
});

/** @type {string|null} */
let activeScenario = null;
/** @type {number|null} */
let latencyOverride = null;

/**
 * Resolves the active scenario from `?mock=`, then storage, then the default.
 * Unknown values fall back to "default" and warn in development.
 *
 * @param {{search?: string, stored?: string|null, warn?: boolean}} [options]
 * @returns {string}
 */
export function resolveScenario({
  search = globalThis.location?.search ?? '',
  stored = getItem(MOCK_KEY),
  warn = Boolean(import.meta.env?.DEV),
} = {}) {
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const candidate = params.get('mock') ?? stored ?? getConfig().mock.defaultScenario;

  if (SCENARIOS.includes(candidate)) {
    return candidate;
  }

  if (warn) {
    console.warn(
      `[cells-wallet] Unknown mock scenario "${candidate}", using "${getConfig().mock.defaultScenario}".`,
    );
  }
  return getConfig().mock.defaultScenario;
}

/**
 * Returns the cached active scenario, resolving it on first use.
 *
 * @returns {string}
 */
export function getScenario() {
  if (!activeScenario) {
    activeScenario = resolveScenario();
  }
  return activeScenario;
}

/**
 * Activates a scenario for the current session; optionally persists it.
 *
 * @param {string} name
 * @param {{persist?: boolean}} [options]
 * @returns {string} The active scenario.
 */
export function setScenario(name, { persist = false } = {}) {
  const next = SCENARIOS.includes(name) ? name : getConfig().mock.defaultScenario;
  activeScenario = next;
  if (persist) {
    setItem(MOCK_KEY, next);
  }
  return next;
}

/**
 * Overrides latency for every scenario. Tests set it to 0.
 *
 * @param {number|null} ms
 * @returns {void}
 */
export function setLatencyOverride(ms) {
  latencyOverride = Number.isFinite(ms) ? ms : null;
}

/**
 * Returns the latency applied by the simulated API.
 *
 * @param {string} [scenario]
 * @returns {number}
 */
export function getLatency(scenario = getScenario()) {
  if (latencyOverride !== null) {
    return latencyOverride;
  }
  const base = getConfig().mock.latencyMs;
  return scenario === 'slow' ? base * 5 : base;
}

/**
 * Returns the authentication timings for a scenario.
 *
 * @param {string} [scenario]
 * @returns {{otpExpiresInSeconds: number, resendAfterSeconds: number, lockSeconds: number, sessionSeconds: number}}
 */
export function getAuthTiming(scenario = getScenario()) {
  return AUTH_TIMINGS[scenario] ?? AUTH_TIMINGS.default;
}

/**
 * Waits for the configured latency.
 *
 * @param {number} [ms]
 * @returns {Promise<void>}
 */
export function delay(ms = getLatency()) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Restores the initial scenario and latency; used by tests.
 *
 * @returns {void}
 */
export function resetScenario() {
  activeScenario = null;
  latencyOverride = null;
}
