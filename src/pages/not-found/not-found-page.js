import { css, html } from 'lit';
import { CwPage } from '../../shared/cw-page.js';
import { msg } from '../../shared/i18n.js';

/**
 * Fallback page for unknown routes, with a link back to the home page.
 */
export class NotFoundPage extends CwPage {
  static titleKey = 'cw.not-found.title';

  static styles = css`
    :host {
      display: block;
      max-width: 72rem;
      margin: 0 auto;
      padding: var(--fin-spacing-lg);
      font-family: var(--fin-font-family);
      color: var(--fin-color-text);
    }

    section {
      background: var(--fin-color-surface);
      border: var(--fin-border-width-sm) solid var(--fin-color-border-subtle);
      border-radius: var(--fin-border-radius-lg);
      padding: var(--fin-spacing-xl);
    }

    h1 {
      margin: 0 0 var(--fin-spacing-sm);
      font-size: var(--fin-font-size-2xl);
      line-height: var(--fin-line-height-tight);
    }

    h1:focus-visible {
      outline: var(--fin-focus-ring-width) var(--fin-focus-ring-style) var(--fin-focus-ring-color);
      outline-offset: var(--fin-focus-ring-offset);
    }

    p {
      margin: 0 0 var(--fin-spacing-lg);
      color: var(--fin-color-text-subtle);
    }

    a {
      color: var(--fin-color-primary);
      font-weight: var(--fin-font-weight-semibold);
    }

    a:focus-visible {
      outline: var(--fin-focus-ring-width) var(--fin-focus-ring-style) var(--fin-focus-ring-color);
      outline-offset: var(--fin-focus-ring-offset);
    }
  `;

  /**
   * Renders the translated not-found message and return link.
   *
   * @returns {import('lit').TemplateResult}
   */
  render() {
    return html`
      <section>
        <h1 tabindex="-1">${msg('cw.not-found.title')}</h1>
        <p>${msg('cw.not-found.message')}</p>
        <a href="#!/">${msg('cw.not-found.back')}</a>
      </section>
    `;
  }
}

if (!customElements.get('not-found-page')) {
  customElements.define('not-found-page', NotFoundPage);
}
