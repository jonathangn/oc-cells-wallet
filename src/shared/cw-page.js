import { LitElement } from 'lit';
import { PageController } from '@open-cells/page-controller';
import { msg } from './i18n.js';

let hasHandledInitialEntry = false;

/**
 * Allows the next page entry to be treated as the initial load again.
 *
 * @returns {void}
 */
export function resetInitialEntryFocus() {
  hasHandledInitialEntry = false;
}

/**
 * Base class for application pages. It owns the Open Cells page controller,
 * keeps the document title in sync and moves focus to the main heading.
 */
export class CwPage extends LitElement {
  /** @type {string} */
  static titleKey = '';

  constructor() {
    super();
    this.pageController = new PageController(this);
    this.isActivePage = false;
    this._params = {};
    this.__onLocaleStatusChange = () => {
      this.requestUpdate();
      this.syncTitle();
    };
  }

  /**
   * Route parameters assigned by Open Cells before the page is selected. The
   * property must exist for the framework to write it, and reading it triggers a
   * render when the route changes without leaving the page.
   *
   * @returns {Record<string, string>}
   */
  get params() {
    return this._params;
  }

  /**
   * @param {Record<string, string>} params
   * @returns {void}
   */
  set params(params) {
    this._params = params ?? {};
    this.requestUpdate();
  }

  /**
   * Subscribes to locale changes while the page is connected.
   *
   * @returns {void}
   */
  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('app-localize-status-change', this.__onLocaleStatusChange);
  }

  /**
   * Removes the locale listener.
   *
   * @returns {void}
   */
  disconnectedCallback() {
    window.removeEventListener('app-localize-status-change', this.__onLocaleStatusChange);
    super.disconnectedCallback();
  }

  /**
   * Marks the page active, updates the title and focuses the main heading on
   * navigations. The initial document load keeps focus at the start of the page
   * so the first Tab reaches the skip link.
   *
   * @returns {void}
   */
  onPageEnter() {
    this.isActivePage = true;
    this.syncTitle();
    if (!hasHandledInitialEntry) {
      hasHandledInitialEntry = true;
      return;
    }
    this.updateComplete.then(() => this.focusHeading());
  }

  /**
   * Marks the page inactive so it no longer updates the document title.
   *
   * @returns {void}
   */
  onPageLeave() {
    this.isActivePage = false;
  }

  /**
   * Updates `document.title` with the translated title of this page.
   *
   * @returns {void}
   */
  syncTitle() {
    if (!this.isActivePage) {
      return;
    }
    const key = this.constructor.titleKey;
    if (key) {
      document.title = msg(key);
    }
  }

  /**
   * Moves focus to the level-one heading after the first render.
   *
   * @returns {void}
   */
  focusHeading() {
    const heading = this.renderRoot?.querySelector('h1');
    if (heading) {
      if (!heading.hasAttribute('tabindex')) {
        heading.setAttribute('tabindex', '-1');
      }
      heading.focus();
    }
  }
}
