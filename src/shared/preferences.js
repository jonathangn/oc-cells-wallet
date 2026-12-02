import { publish } from '@open-cells/core';
import { appConfig } from '../config/app-config.js';
import { getItem } from './storage.js';

export const PREFERENCES_CHANNEL = 'ch-preferences';
export const THEME_KEY = 'cw:theme';
export const LANGUAGE_KEY = 'cw:lang';
export const THEMES = ['system', 'light', 'dark'];
export const LANGUAGES = appConfig.supportedLanguages;

/**
 * Returns the stored theme, defaulting to the system preference.
 *
 * @returns {'system'|'light'|'dark'}
 */
export function getStoredTheme() {
  const stored = getItem(THEME_KEY);
  return THEMES.includes(stored) ? stored : 'system';
}

/**
 * Returns the applied language, reading storage before the document.
 *
 * @returns {'es'|'en'}
 */
export function getStoredLanguage() {
  const stored = getItem(LANGUAGE_KEY);
  if (LANGUAGES.includes(stored)) {
    return stored;
  }
  const current = typeof document === 'undefined' ? '' : document.documentElement.lang;
  return LANGUAGES.includes(current) ? current : appConfig.defaultLanguage;
}

/**
 * Returns the complete preference snapshot shared between pages.
 *
 * @returns {{theme: 'system'|'light'|'dark', lang: 'es'|'en'}}
 */
export function currentPreferences() {
  return { theme: getStoredTheme(), lang: getStoredLanguage() };
}

/**
 * Publishes the complete preference snapshot, optionally overriding fields.
 * Publishing the full object keeps late subscribers correct, because the
 * channel only replays its last value.
 *
 * @param {{theme?: 'system'|'light'|'dark', lang?: 'es'|'en'}} [overrides]
 * @returns {{theme: 'system'|'light'|'dark', lang: 'es'|'en'}}
 */
export function publishPreferences(overrides = {}) {
  const value = { ...currentPreferences(), ...overrides };
  publish(PREFERENCES_CHANNEL, value);
  return value;
}
