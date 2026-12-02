import { startApp, subscribe } from '@open-cells/core';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { setLanguage } from './i18n.js';
import { publishPreferences } from './preferences.js';
import { clearMemory } from './storage.js';
import { setTheme } from './theme.js';

function lastPreference() {
  const node = document.createElement('div');
  document.body.appendChild(node);
  const received = [];
  subscribe('ch-preferences', node, (value) => received.push(value));
  return received.at(-1);
}

describe('preferences channel', () => {
  beforeAll(() => {
    document.body.innerHTML = '<main id="app-content"></main>';
    startApp({
      mainNode: 'app-content',
      routes: [{ name: 'home', path: '/', action: async () => {} }],
    });
  });

  beforeEach(() => {
    localStorage.clear();
    clearMemory();
    document.documentElement.lang = 'es';
  });

  it('publishes the complete snapshot on startup', () => {
    publishPreferences();
    expect(lastPreference()).toEqual({ theme: 'system', lang: 'es' });
  });

  it('publishes theme and language together so a late subscriber gets both', () => {
    setTheme('dark');
    setLanguage('en');

    expect(lastPreference()).toEqual({ theme: 'dark', lang: 'en' });
  });

  it('keeps the current language when only the theme changes', () => {
    setLanguage('en');
    setTheme('light');

    expect(lastPreference()).toEqual({ theme: 'light', lang: 'en' });
  });
});
