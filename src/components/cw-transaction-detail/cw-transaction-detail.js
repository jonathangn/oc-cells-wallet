import 'fin-elements/fin-button';
import { css, html, LitElement, nothing } from 'lit';
import { getConfig } from '../../config/app-config.js';
import { announce } from '../../shared/announcer.js';
import { msg } from '../../shared/i18n.js';

/**
 * Formats a signed decimal amount as COP money.
 *
 * @param {string} amount
 * @param {{locale?: string, currency?: string}} [options]
 * @returns {string}
 */
function formatAmount(
  amount,
  { locale = getConfig().locale, currency = getConfig().currency } = {},
) {
  const value = Number(amount);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

/**
 * Formats an ISO date as a long date and time.
 *
 * @param {string} date
 * @param {string} [locale]
 * @returns {string}
 */
function formatLongDate(date, locale = getConfig().locale) {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(value);
}

/**
 * Translates a movement category, falling back to "Otros"/"Other".
 *
 * @param {string} category
 * @returns {string}
 */
function categoryLabel(category) {
  const key = `cw.category.${category}`;
  const translated = msg(key);
  return translated === key ? msg('cw.category.other') : translated;
}

/**
 * Modal dialog with the detail of one movement.
 *
 * Uses a native `<dialog>` opened with `showModal()`: the browser inerts the rest
 * of the page, traps focus, closes on Escape and restores focus to the element
 * that was focused when it opened. A click on the backdrop is detected by
 * comparing the click target with the dialog itself.
 *
 * Custom element: `cw-transaction-detail`.
 *
 * @fires cw-transaction-detail-close - When the dialog closes, for any reason.
 */
export class CwTransactionDetail extends LitElement {
  static properties = {
    transaction: { attribute: false, state: true },
  };

  static styles = css`
    :host {
      display: contents;
      font-family: var(--fin-font-family);
      color: var(--fin-color-text);
    }

    dialog {
      box-sizing: border-box;
      width: min(32rem, calc(100vw - 2 * var(--fin-spacing-md)));
      max-height: calc(100vh - 2 * var(--fin-spacing-md));
      padding: 0;
      border: var(--fin-border-width-sm) solid var(--fin-color-border-subtle);
      border-radius: var(--fin-border-radius-lg);
      background: var(--fin-color-surface);
      color: var(--fin-color-text);
    }

    dialog::backdrop {
      background: var(--fin-color-backdrop, rgb(0 0 0 / 50%));
    }

    .content {
      padding: var(--fin-spacing-lg);
    }

    header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--fin-spacing-sm);
      margin-bottom: var(--fin-spacing-md);
    }

    h2 {
      margin: 0;
      font-size: var(--fin-font-size-xl);
      line-height: var(--fin-line-height-tight);
      overflow-wrap: anywhere;
    }

    h2:focus-visible {
      outline: var(--fin-focus-ring-width) var(--fin-focus-ring-style) var(--fin-focus-ring-color);
      outline-offset: var(--fin-focus-ring-offset);
    }

    .amount {
      margin: 0 0 var(--fin-spacing-md);
      font-size: var(--fin-font-size-2xl);
      font-weight: var(--fin-font-weight-semibold);
      font-variant-numeric: tabular-nums;
    }

    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: var(--fin-spacing-xs) var(--fin-spacing-md);
      margin: 0;
    }

    dt {
      color: var(--fin-color-text-subtle);
    }

    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }

    @media (max-width: 480px) {
      dialog {
        width: calc(100vw - 2 * var(--fin-spacing-sm));
      }

      .content {
        padding: var(--fin-spacing-md);
      }
    }
  `;

  constructor() {
    super();
    /** @type {Record<string, unknown>|null} */
    this.transaction = null;
    /** @type {Element|null} */
    this.__returnFocus = null;
  }

  /**
   * @returns {HTMLDialogElement|null}
   */
  get dialog() {
    return this.renderRoot?.querySelector('dialog') ?? null;
  }

  /**
   * Opens the dialog with a movement as a modal.
   *
   * `showModal()` throws when the dialog is already open, so reopening replaces
   * the content instead of calling it twice.
   *
   * @param {Record<string, unknown>} transaction
   * @param {{returnFocus?: Element|null}} [options] Element to focus on close;
   *   the currently focused one when omitted. Pages pass the row that opened the
   *   dialog, because a programmatic activation does not move focus.
   * @returns {void}
   */
  open(transaction, { returnFocus = null } = {}) {
    this.__returnFocus = returnFocus ?? this.__deepActiveElement();
    this.transaction = transaction ?? null;
    this.updateComplete.then(() => {
      const dialog = this.dialog;
      if (!dialog) {
        return;
      }
      if (!dialog.open) {
        dialog.showModal();
      }
      this.renderRoot?.querySelector('h2')?.focus();
      announce(msg('cw.transaction-detail.title'));
    });
  }

  /**
   * Closes the dialog and notifies the consumer; the browser restores focus.
   *
   * @returns {void}
   */
  close() {
    const dialog = this.dialog;
    if (dialog?.open) {
      dialog.close();
    }
  }

  /**
   * Emits the close event once the dialog has closed, whatever closed it.
   *
   * @returns {void}
   */
  handleClose() {
    this.dispatchEvent(
      new CustomEvent('cw-transaction-detail-close', { bubbles: true, composed: true }),
    );
    this.restoreFocus();
  }

  /**
   * Follows the active element down through open shadow roots.
   *
   * @returns {Element|null}
   */
  __deepActiveElement() {
    let active = this.ownerDocument?.activeElement ?? null;
    while (active?.shadowRoot?.activeElement) {
      active = active.shadowRoot.activeElement;
    }
    return active;
  }

  /**
   * Returns focus to the element that opened the dialog. The browser restores it
   * only within the same tree, and a movement row lives in a shadow root, so the
   * element is remembered and focused explicitly.
   *
   * @returns {void}
   */
  restoreFocus() {
    const target = this.__returnFocus;
    this.__returnFocus = null;
    if (target && typeof target.focus === 'function' && target.isConnected) {
      target.focus();
    }
  }

  /**
   * Closes when the backdrop is clicked. The dialog element fills the viewport
   * area of its box, so a click whose target is the dialog itself is outside the
   * content panel.
   *
   * @param {MouseEvent} event
   * @returns {void}
   */
  handleClick(event) {
    if (event.target === this.dialog) {
      this.close();
    }
  }

  /**
   * Closes on Escape. The native dialog already does this for real key events;
   * handling it here keeps the behaviour deterministic for synthetic events
   * (tests) and when focus sits inside a nested shadow root.
   *
   * @param {KeyboardEvent} event
   * @returns {void}
   */
  handleKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    }
  }

  /**
   * @returns {import('lit').TemplateResult}
   */
  render() {
    const transaction = this.transaction;
    const income = Number(transaction?.amount ?? 0) >= 0;
    return html`
      <dialog
        aria-labelledby="cw-transaction-detail-title"
        @close=${this.handleClose}
        @click=${this.handleClick}
        @keydown=${this.handleKeydown}
      >
        <div class="content">
          ${
            transaction
              ? html`
                  <header>
                    <h2 id="cw-transaction-detail-title" tabindex="-1">
                      ${transaction.description}
                    </h2>
                    <fin-button variant="ghost" @click=${() => this.close()}>
                      ${msg('cw.transaction-detail.close')}
                    </fin-button>
                  </header>
                  <p class="amount">${formatAmount(String(transaction.amount))}</p>
                  <dl>
                    <dt>${msg('cw.transaction-detail.type')}</dt>
                    <dd>
                      ${msg(
                        income
                          ? 'cw.transaction-detail.type.income'
                          : 'cw.transaction-detail.type.expense',
                      )}
                    </dd>
                    <dt>${msg('cw.transaction-detail.dateLabel')}</dt>
                    <dd>${formatLongDate(String(transaction.date))}</dd>
                    <dt>${msg('cw.transaction-detail.status')}</dt>
                    <dd>
                      ${msg(`cw.transaction-detail.status.${transaction.status ?? 'completed'}`)}
                    </dd>
                    <dt>${msg('cw.transaction-detail.categoryLabel')}</dt>
                    <dd>${categoryLabel(String(transaction.category ?? 'other'))}</dd>
                    <dt>${msg('cw.transaction-detail.referenceLabel')}</dt>
                    <dd>${transaction.reference}</dd>
                  </dl>
                `
              : nothing
          }
        </div>
      </dialog>
    `;
  }
}

if (!customElements.get('cw-transaction-detail')) {
  customElements.define('cw-transaction-detail', CwTransactionDetail);
}
