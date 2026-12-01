import {
  intlState,
  requestResources,
  resetIntl,
  setLang,
  setLocalesHost,
  setUrl,
  setUseBundles,
  setWarnOnMissingKeys,
  t,
} from '@open-cells/localize';
import es from '../locales/es.json';
import {
  LANGUAGE_KEY,
  LANGUAGES,
  PREFERENCES_CHANNEL,
  getStoredLanguage,
  publishPreferences,
} from './preferences.js';
import { getItem, setItem } from './storage.js';

export { LANGUAGE_KEY, LANGUAGES, PREFERENCES_CHANNEL };

/**
 * Resolves the language to use on startup: the stored one, then the base language
 * of the browser when supported, then Spanish.
 *
 * @param {{stored?: string|null, navigatorLanguage?: string}} [options]
 * @returns {'es'|'en'}
 */
export function resolveInitialLang({
  stored = getItem(LANGUAGE_KEY),
  navigatorLanguage = globalThis.navigator?.language,
} = {}) {
  if (LANGUAGES.includes(stored)) {
    return stored;
  }
  const base = String(navigatorLanguage ?? '')
    .split('-')[0]
    .toLowerCase();
  return LANGUAGES.includes(base) ? base : 'es';
}

/**
 * Fills `{name}` placeholders for the Spanish fallback catalog.
 *
 * @param {string} key
 * @param {Record<string, string|number>} [params]
 * @returns {string} The fallback text, or the key when it has no fallback.
 */
export function fallbackMessage(key, params) {
  const template = es[key];
  if (!template) {
    return key;
  }
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    params[name] !== undefined ? String(params[name]) : match,
  );
}

/**
 * Translates a key, falling back to the Spanish catalog and finally to the key.
 *
 * @param {string} key
 * @param {Record<string, string|number>} [params]
 * @returns {string}
 */
export function msg(key, params) {
  return t(key, params) ?? fallbackMessage(key, params);
}

/**
 * Returns the Vite base without its trailing slash, so localize can join the
 * locale path and the service worker can register under the same subpath.
 *
 * @returns {string}
 */
export function localeHost() {
  const base = import.meta.env?.BASE_URL ?? '/';
  return base.endsWith('/') ? base.slice(0, -1) : base;
}

/**
 * Configures localize, resolves the initial language and loads the resources.
 * When loading fails, Spanish fallback texts remain and the error is reported.
 *
 * @param {{
 *   request?: typeof requestResources,
 *   storage?: {
 *     getItem: (key: string) => string|null,
 *     setItem: (key: string, value: string) => void,
 *   },
 *   navigatorLanguage?: string,
 * }} [options]
 * @returns {Promise<{lang: 'es'|'en', error: boolean}>}
 */
export async function initI18n({
  request = requestResources,
  storage = { getItem, setItem },
  navigatorLanguage = globalThis.navigator?.language,
} = {}) {
  setLocalesHost(localeHost());
  setUrl('locales/locales.json');
  setUseBundles(false);
  setWarnOnMissingKeys(Boolean(import.meta.env?.DEV));

  const initial = resolveInitialLang({
    stored: storage.getItem(LANGUAGE_KEY),
    navigatorLanguage,
  });
  setLang(initial);

  await request();

  const resources = intlState.getResources();
  const failed = !resources || !resources[initial] || !resources.es;
  if (failed) {
    setLang('es');
    storage.setItem(LANGUAGE_KEY, 'es');
    return { lang: 'es', error: true };
  }

  return { lang: initial, error: false };
}

/**
 * Returns the language currently applied, reading storage before the document.
 *
 * @returns {'es'|'en'}
 */
export function getLanguage() {
  return getStoredLanguage();
}

/**
 * Changes the application language, persists it and publishes the preference.
 *
 * @param {string} lang
 * @returns {'es'|'en'} The applied language.
 */
export function setLanguage(lang) {
  const next = LANGUAGES.includes(lang) ? lang : 'es';
  setLang(next);
  setItem(LANGUAGE_KEY, next);
  publishPreferences({ lang: next });
  return next;
}

/**
 * Clears loaded resources and caches; used by tests.
 *
 * @returns {void}
 */
export function resetI18n() {
  resetIntl();
}
