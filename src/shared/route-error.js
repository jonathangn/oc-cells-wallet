import { LitElement, css, html } from 'lit';
import 'fin-elements/fin-button';
import { msg } from './i18n.js';

/**
 * Page shown when a route's dynamic import fails. It keeps the app usable with a
 * translated message and a retry that reloads the route.
 */
export class CwRouteError extends LitElement {
  static properties = {
    retry: { attribute: false },
  };

  static styles = css`
    :host {
      display: block;
      padding: var(--fin-spacing-xl);
    }

    h1 {
      margin: 0 0 var(--fin-spacing-sm);
      color: var(--fin-color-text);
      font-family: var(--fin-font-family);
      font-size: var(--fin-font-size-2xl);
    }

    p {
      margin: 0 0 var(--fin-spacing-lg);
      color: var(--fin-color-text-subtle);
      font-family: var(--fin-font-family);
    }
  `;

  constructor() {
    super();
    this.retry = () => globalThis.location?.reload();
  }

  /**
   * Renders the translated error state with a retry control.
   *
   * @returns {import('lit').TemplateResult}
   */
  render() {
    return html`
      <h1 tabindex="-1">${msg('cw.route-error.title')}</h1>
      <p>${msg('cw.route-error.message')}</p>
      <fin-button @click=${() => this.retry()}>${msg('cw.route-error.retry')}</fin-button>
    `;
  }
}

/**
 * Registers the error component under the tag Open Cells expects for a page.
 *
 * @param {string} tagName
 * @param {{retry?: () => void}} [options]
 * @returns {boolean} Whether the element was registered.
 */
export function defineRouteError(tagName, { retry } = {}) {
  if (customElements.get(tagName)) {
    return false;
  }
  customElements.define(
    tagName,
    class extends CwRouteError {
      constructor() {
        super();
        if (retry) {
          this.retry = retry;
        }
      }
    },
  );
  return true;
}
