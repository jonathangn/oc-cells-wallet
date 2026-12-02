import { beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_VERSION } from '../../config/version.js';
import en from '../../locales/en.json';
import es from '../../locales/es.json';
import { initI18n, resetI18n } from '../../shared/i18n.js';
import { resetSession, start } from '../../shared/session.js';
import { clearSessionMemory } from '../../shared/storage.js';
import './home-page.js';

/**
 * Loads both catalogs into localize so English can be rendered in happy-dom.
 *
 * @param {'es'|'en'} language
 * @returns {Promise<void>}
 */
async function useLanguage(language) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ es, en }))),
  );
  await initI18n({
    storage: { getItem: () => language, setItem: () => {} },
    navigatorLanguage: language,
  });
}

describe('home page', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    resetSession();
    sessionStorage.clear();
    clearSessionMemory();
    resetI18n();
    vi.unstubAllGlobals();
  });

  it('greets the person with their name and shows the version', async () => {
    start({
      user: { id: 'p-001', name: 'Ana Pérez' },
      accessToken: 'mock-token',
      expiresInSeconds: 900,
    });
    await useLanguage('es');

    const page = document.createElement('home-page');
    document.body.appendChild(page);
    await page.updateComplete;

    const headings = page.renderRoot.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toContain('Ana Pérez');
    expect(page.renderRoot.textContent).toContain('Bienvenido a tu billetera');
    expect(page.renderRoot.textContent).toContain(APP_VERSION);
  });

  it('shows the restoring state without a session', async () => {
    await useLanguage('es');
    const page = document.createElement('home-page');
    document.body.appendChild(page);
    await page.updateComplete;

    expect(page.renderRoot.querySelector('h1').textContent).toContain('Restaurando tu sesión');
  });

  it('renders the greeting in English', async () => {
    start({
      user: { id: 'p-001', name: 'Ana Pérez' },
      accessToken: 'mock-token',
      expiresInSeconds: 900,
    });
    await useLanguage('en');

    const page = document.createElement('home-page');
    document.body.appendChild(page);
    await page.updateComplete;

    expect(page.renderRoot.querySelector('h1').textContent).toContain('Hello, Ana Pérez');
  });
});
