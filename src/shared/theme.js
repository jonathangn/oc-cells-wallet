import {
  PREFERENCES_CHANNEL,
  THEME_KEY,
  THEMES,
  getStoredTheme,
  publishPreferences,
} from './preferences.js';
import { setItem } from './storage.js';

export { PREFERENCES_CHANNEL, THEME_KEY, THEMES };

/**
 * Returns the stored theme, defaulting to the system preference.
 *
 * @returns {'system'|'light'|'dark'}
 */
export function getTheme() {
  return getStoredTheme();
}

/**
 * Applies a theme to the document root. The system theme removes the attribute so
 * fin-elements can follow `prefers-color-scheme`.
 *
 * @param {'system'|'light'|'dark'} theme
 * @param {HTMLElement} [root]
 * @returns {void}
 */
export function applyTheme(theme, root = document.documentElement) {
  if (theme === 'light' || theme === 'dark') {
    root.setAttribute('data-fin-theme', theme);
  } else {
    root.removeAttribute('data-fin-theme');
  }
}

/**
 * Persists and applies a theme, then publishes the full preferences snapshot.
 *
 * @param {'system'|'light'|'dark'} theme
 * @returns {'system'|'light'|'dark'} The applied theme.
 */
export function setTheme(theme) {
  const next = THEMES.includes(theme) ? theme : 'system';
  setItem(THEME_KEY, next);
  applyTheme(next);
  publishPreferences({ theme: next });
  return next;
}

/**
 * Applies the stored theme during startup.
 *
 * @returns {'system'|'light'|'dark'}
 */
export function initTheme() {
  const theme = getTheme();
  applyTheme(theme);
  return theme;
}
