import { startApp, subscribe } from '@open-cells/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSession, start } from '../../shared/session.js';
import { clearMemory, clearSessionMemory } from '../../shared/storage.js';
import './cw-app-header.js';

const USER = { id: 'p-001', name: 'Ana Pérez' };

function startTestSession() {
  start({ user: USER, accessToken: 'mock-token', expiresInSeconds: 900 });
}

describe('cw-app-header', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    clearMemory();
    clearSessionMemory();
    resetSession();
    document.body.innerHTML = '<div id="cw-announcer" aria-live="polite"></div>';
    document.documentElement.removeAttribute('data-fin-theme');
    document.documentElement.lang = 'es';
  });

  it('renders accessible translated theme and language controls', async () => {
    const header = document.createElement('cw-app-header');
    document.body.appendChild(header);
    await header.updateComplete;

    const selects = header.renderRoot.querySelectorAll('fin-select');
    expect(selects).toHaveLength(2);
    expect(selects[0].label).toBe('Tema');
    expect(selects[1].label).toBe('Idioma');
  });

  it('applies a theme and announces the change', async () => {
    const header = document.createElement('cw-app-header');
    document.body.appendChild(header);
    await header.updateComplete;

    header.handleThemeChange({ detail: { value: 'dark' } });
    await header.updateComplete;

    expect(document.documentElement.getAttribute('data-fin-theme')).toBe('dark');
    expect(localStorage.getItem('cw:theme')).toBe('dark');
    expect(document.getElementById('cw-announcer').textContent).toContain('Oscuro');
  });

  it('changes the language and announces the change', async () => {
    const header = document.createElement('cw-app-header');
    document.body.appendChild(header);
    await header.updateComplete;

    header.handleLanguageChange({ detail: { value: 'en' } });
    await header.updateComplete;

    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('cw:lang')).toBe('en');
    expect(document.getElementById('cw-announcer').textContent).toContain('English');
  });

  it('hides the session controls without a session', async () => {
    const header = document.createElement('cw-app-header');
    document.body.appendChild(header);
    await header.updateComplete;

    expect(header.renderRoot.querySelector('.user')).toBeNull();
    expect(header.renderRoot.querySelector('fin-button')).toBeNull();
  });

  it('shows the name and an accessible logout button with a session', async () => {
    startTestSession();
    const header = document.createElement('cw-app-header');
    document.body.appendChild(header);
    await header.updateComplete;

    expect(header.renderRoot.querySelector('.user').textContent).toContain('Ana Pérez');

    const button = header.renderRoot.querySelector('fin-button');
    await button.updateComplete;
    expect(button.textContent).toContain('Cerrar sesión');
  });

  it('closes the session locally from the header', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 204 })),
    );
    startTestSession();
    const header = document.createElement('cw-app-header');
    header.navigate = vi.fn();
    document.body.appendChild(header);
    await header.updateComplete;

    header.handleLogout();
    await header.updateComplete;

    expect(sessionStorage.getItem('cw:session')).toBeNull();
    expect(header.renderRoot.querySelector('.user')).toBeNull();
    expect(header.navigate).toHaveBeenCalledWith('login');
    expect(document.getElementById('cw-announcer').textContent).toContain('Sesión cerrada');
    vi.unstubAllGlobals();
  });

  it('publishes ch-session and replays it to late subscribers', async () => {
    document.body.innerHTML = '<main id="app-content"></main>';
    startApp({ mainNode: 'app-content', routes: [] });
    startTestSession();

    const header = document.createElement('cw-app-header');
    document.body.appendChild(header);
    await header.updateComplete;

    const node = document.createElement('div');
    const values = [];
    subscribe('ch-session', node, (value) => values.push(value));

    expect(values.at(-1)).toMatchObject({
      authenticated: true,
      user: { id: 'p-001', name: 'Ana Pérez' },
    });
  });
});
