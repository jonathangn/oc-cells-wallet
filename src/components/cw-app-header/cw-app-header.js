import { ElementController } from '@open-cells/element-controller';
import { navigate } from '@open-cells/core';
import 'fin-elements/fin-button';
import 'fin-elements/fin-select';
import { LitElement, css, html, nothing } from 'lit';
import { authManager } from '../../data/auth-manager.js';
import { announce } from '../../shared/announcer.js';
import { LANGUAGES, getLanguage, msg, setLanguage } from '../../shared/i18n.js';
import {
  end as endSession,
  SESSION_CHANNEL,
  subscribe as subscribeSession,
} from '../../shared/session.js';
import { PREFERENCES_CHANNEL, THEMES, getTheme, setTheme } from '../../shared/theme.js';

/**
 * Application header with persisted theme and language controls.
 */
export class CwAppHeader extends LitElement {
  static properties = {
    theme: { state: true },
    language: { state: true },
    sessionState: { state: true },
  };

  static styles = css`
    :host {
      display: block;
      background: var(--fin-color-surface);
      border-bottom: var(--fin-border-width-sm) solid var(--fin-color-border-subtle);
    }

    header {
      display: flex;
      flex-direction: column;
      gap: var(--fin-spacing-sm);
      max-width: 72rem;
      margin: 0 auto;
      padding: var(--fin-spacing-md) var(--fin-spacing-lg);
    }

    .brand {
      color: var(--fin-color-text);
      font-family: var(--fin-font-family);
      font-size: var(--fin-font-size-lg);
      font-weight: var(--fin-font-weight-bold);
      text-decoration: none;
    }

    .brand:focus-visible {
      outline: var(--fin-focus-ring-width) var(--fin-focus-ring-style) var(--fin-focus-ring-color);
      outline-offset: var(--fin-focus-ring-offset);
    }

    .controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--fin-spacing-sm);
    }

    .session {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--fin-spacing-sm);
    }

    .user {
      color: var(--fin-color-text);
      font-size: var(--fin-font-size-sm);
      font-weight: var(--fin-font-weight-medium);
    }

    fin-select {
      min-width: 10rem;
    }

    @media (min-width: 48rem) {
      header {
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
      }
    }
  `;

  constructor() {
    super();
    this.elementController = new ElementController(this);
    this.theme = getTheme();
    this.language = getLanguage();
    this.navigate = navigate;
    this.sessionState = { authenticated: false, user: null, expiresAt: null };
    this.__unsubscribeSession = null;
    this.__onLocaleStatusChange = () => {
      this.language = getLanguage();
      this.theme = getTheme();
      this.requestUpdate();
    };
  }

  /**
   * Subscribes to preferences and locale changes.
   *
   * @returns {void}
   */
  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('app-localize-status-change', this.__onLocaleStatusChange);
    this.elementController.subscribe(PREFERENCES_CHANNEL, (preferences) =>
      this.onPreferences(preferences),
    );
    this.__unsubscribeSession = subscribeSession((state) => {
      this.sessionState = state;
      this.elementController.publish(SESSION_CHANNEL, state);
    });
  }

  /**
   * Removes listeners and channel subscriptions.
   *
   * @returns {void}
   */
  disconnectedCallback() {
    window.removeEventListener('app-localize-status-change', this.__onLocaleStatusChange);
    this.elementController.unsubscribe(PREFERENCES_CHANNEL);
    this.__unsubscribeSession?.();
    super.disconnectedCallback();
  }

  /**
   * Applies preferences published by any page or control.
   *
   * @param {{theme?: string, lang?: string}} preferences
   * @returns {void}
   */
  onPreferences(preferences) {
    if (preferences?.theme) {
      this.theme = preferences.theme;
    }
    if (preferences?.lang) {
      this.language = preferences.lang;
    }
  }

  /**
   * @returns {{value: string, label: string}[]}
   */
  themeOptions() {
    return THEMES.map((theme) => ({ value: theme, label: msg(`cw.header.theme.${theme}`) }));
  }

  /**
   * @returns {{value: string, label: string}[]}
   */
  languageOptions() {
    return LANGUAGES.map((language) => ({
      value: language,
      label: msg(`cw.header.lang.${language}`),
    }));
  }

  /**
   * @param {CustomEvent<{value: string}>} event
   * @returns {void}
   */
  handleThemeChange(event) {
    this.theme = setTheme(event.detail?.value ?? 'system');
    announce(msg('cw.header.theme.changed', { value: msg(`cw.header.theme.${this.theme}`) }));
  }

  /**
   * @param {CustomEvent<{value: string}>} event
   * @returns {void}
   */
  handleLanguageChange(event) {
    this.language = setLanguage(event.detail?.value ?? 'es');
    announce(msg('cw.header.lang.changed', { value: msg(`cw.header.lang.${this.language}`) }));
  }

  /**
   * Ends the session locally, announces it and returns to login.
   *
   * @returns {void}
   */
  handleLogout() {
    void authManager.logout();
    endSession('logout');
    announce(msg('cw.session.logout-done'));
    this.navigate('login');
  }

  /**
   * Renders the app name and both preference controls.
   *
   * @returns {import('lit').TemplateResult}
   */
  render() {
    return html`
      <header>
        <a class="brand" href="#!/">${msg('cw.app.name')}</a>
        <div class="controls">
          <fin-select
            label=${msg('cw.header.theme.label')}
            .options=${this.themeOptions()}
            value=${this.theme}
            @fin-input=${this.handleThemeChange}
          ></fin-select>
          <fin-select
            label=${msg('cw.header.lang.label')}
            .options=${this.languageOptions()}
            value=${this.language}
            @fin-input=${this.handleLanguageChange}
          ></fin-select>
          ${
            this.sessionState.authenticated
              ? html`
                  <div class="session">
                    <span class="user">${this.sessionState.user?.name}</span>
                    <fin-button variant="ghost" @click=${this.handleLogout}>
                      ${msg('cw.session.logout')}
                    </fin-button>
                  </div>
                `
              : nothing
          }
        </div>
      </header>
    `;
  }
}

if (!customElements.get('cw-app-header')) {
  customElements.define('cw-app-header', CwAppHeader);
}
