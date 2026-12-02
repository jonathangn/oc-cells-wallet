import { beforeEach, describe, expect, it } from 'vitest';
import { APP_VERSION } from '../../config/version.js';
import './home-page.js';

describe('home page', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('renders a single level-one heading, the welcome text and the version', async () => {
    const page = document.createElement('home-page');
    document.body.appendChild(page);
    await page.updateComplete;

    const headings = page.renderRoot.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toContain('Inicio');
    expect(page.renderRoot.textContent).toContain('Bienvenido a tu billetera');
    expect(page.renderRoot.textContent).toContain(APP_VERSION);
  });
});
