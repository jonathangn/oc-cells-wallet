import { beforeEach, describe, expect, it } from 'vitest';
import { clearMemory } from '../../shared/storage.js';
import './cw-app-header.js';

describe('cw-app-header', () => {
  beforeEach(() => {
    localStorage.clear();
    clearMemory();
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
});
