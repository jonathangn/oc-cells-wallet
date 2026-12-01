import { beforeEach, describe, expect, it } from 'vitest';
import { NotFoundPage } from './not-found-page.js';

describe('not-found page', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.title = '';
  });

  it('renders the translated title and a link back home', async () => {
    const page = document.createElement('not-found-page');
    document.body.appendChild(page);
    await page.updateComplete;

    expect(NotFoundPage.titleKey).toBe('cw.not-found.title');
    expect(page.renderRoot.querySelector('h1').textContent).toContain('Página no encontrada');

    const link = page.renderRoot.querySelector('a');
    expect(link.getAttribute('href')).toBe('#!/');
    expect(link.textContent).toContain('Volver al inicio');
  });
});
