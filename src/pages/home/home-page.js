import { css, html, nothing } from 'lit';
import { APP_VERSION } from '../../config/version.js';
import { CwPage } from '../../shared/cw-page.js';
import { msg } from '../../shared/i18n.js';
import { subscribe } from '../../shared/session.js';

/**
 * Home page: private greeting with the person's name plus the visible app version.
 */
export class HomePage extends CwPage {
  static titleKey = 'cw.home.title';

  static properties = {
    sessionState: { state: true },
  };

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
      font-size: var(--fin-font-size-3xl);
      line-height: var(--fin-line-height-tight);
    }

    h1:focus-visible {
      outline: var(--fin-focus-ring-width) var(--fin-focus-ring-style) var(--fin-focus-ring-color);
      outline-offset: var(--fin-focus-ring-offset);
    }

    p {
      margin: 0 0 var(--fin-spacing-sm);
      font-size: var(--fin-font-size-lg);
      line-height: var(--fin-line-height-relaxed);
    }

    footer {
      margin-top: var(--fin-spacing-xl);
      color: var(--fin-color-text-subtle);
      font-size: var(--fin-font-size-sm);
    }
  `;

  /**
   * Subscribes to the session to keep the greeting current.
   *
   * @returns {void}
   */
  connectedCallback() {
    super.connectedCallback();
    this.__unsubscribeSession = subscribe((state) => {
      this.sessionState = state;
    });
  }

  /**
   * Removes the session subscription.
   *
   * @returns {void}
   */
  disconnectedCallback() {
    this.__unsubscribeSession?.();
    super.disconnectedCallback();
  }

  /**
   * Renders the greeting, the welcome text and the version.
   *
   * @returns {import('lit').TemplateResult}
   */
  render() {
    const user = this.sessionState?.authenticated ? this.sessionState.user : null;
    return html`
      <section>
        <h1 tabindex="-1">
          ${user ? msg('cw.session.greeting', { name: user.name }) : msg('cw.session.restoring')}
        </h1>
        ${
          user
            ? html`
                <p>${msg('cw.home.welcome')}</p>
                <p>${msg('cw.home.description')}</p>
              `
            : nothing
        }
        <footer>${msg('cw.home.version', { version: APP_VERSION })}</footer>
      </section>
    `;
  }
}

if (!customElements.get('home-page')) {
  customElements.define('home-page', HomePage);
}
