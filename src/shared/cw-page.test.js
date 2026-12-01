import { html } from 'lit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CwPage, resetInitialEntryFocus } from './cw-page.js';

class TestPage extends CwPage {
  static titleKey = 'cw.home.title';

  render() {
    return html`<h1 tabindex="-1">Test</h1>`;
  }
}

if (!customElements.get('test-page')) {
  customElements.define('test-page', TestPage);
}

describe('CwPage', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.title = '';
    resetInitialEntryFocus();
  });

  it('updates the document title when entering the page', async () => {
    const page = document.createElement('test-page');
    document.body.appendChild(page);
    await page.updateComplete;

    page.onPageEnter();

    expect(document.title).toBe('Inicio');
  });

  it('moves focus to the main heading on subsequent page entries', async () => {
    const page = document.createElement('test-page');
    document.body.appendChild(page);
    await page.updateComplete;

    page.onPageEnter();
    const heading = page.renderRoot.querySelector('h1');
    const focus = vi.spyOn(heading, 'focus');

    page.onPageEnter();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(heading.getAttribute('tabindex')).toBe('-1');
    expect(focus).toHaveBeenCalled();
  });
});
