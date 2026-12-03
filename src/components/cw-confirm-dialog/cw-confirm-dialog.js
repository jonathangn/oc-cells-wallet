import 'fin-elements/fin-button';
import { css, html, LitElement, nothing } from 'lit';
import { announce } from '../../shared/announcer.js';
import { msg } from '../../shared/i18n.js';

/**
 * Confirmation dialog for leaving a flow with unsent data.
 *
 * Native `<dialog>` with `showModal()`, like `cw-transaction-detail`: the page is
 * inert, focus is trapped, Escape closes it and the browser restores focus to the
 * element that was focused before opening. The safe action ("Seguir aquí") is
 * focused first and Escape behaves like it.
 *
 * @fires cw-confirm-dialog-result - With `detail.confirmed` when the person chooses.
 */
export class CwConfirmDialog extends LitElement {
  static properties = {
    title: { type: String },
    message: { type: String },
  };

  static styles = css`
    :host {
      display: contents;
      font-family: var(--fin-font-family);
      color: var(--fin-color-text);
    }

    dialog {
      box-sizing: border-box;
      width: min(28rem, calc(100vw - 2 * var(--fin-spacing-md)));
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
      display: flex;
      flex-direction: column;
      gap: var(--fin-spacing-md);
      padding: var(--fin-spacing-lg);
    }

    h2 {
      margin: 0;
      font-size: var(--fin-font-size-xl);
      line-height: var(--fin-line-height-tight);
      overflow-wrap: anywhere;
    }

    p {
      margin: 0;
      color: var(--fin-color-text-subtle);
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--fin-spacing-sm);
      justify-content: flex-end;
    }

    @media (max-width: 480px) {
      dialog {
        width: calc(100vw - 2 * var(--fin-spacing-sm));
      }
    }
  `;

  constructor() {
    super();
    this.title = '';
    this.message = '';
    this.__open = false;
  }

  /**
   * @returns {HTMLDialogElement|null}
   */
  get dialog() {
    return this.renderRoot?.querySelector('dialog') ?? null;
  }

  /**
   * Opens the dialog and focuses the safe action.
   *
   * @param {{title?: string, message?: string}} [options]
   * @returns {void}
   */
  open({ title, message } = {}) {
    this.title = title ?? msg('cw.leave-confirm.title');
    this.message = message ?? msg('cw.leave-confirm.message');
    this.requestUpdate();
    this.updateComplete.then(() => {
      const dialog = this.dialog;
      if (!dialog) {
        return;
      }
      if (!dialog.open) {
        dialog.showModal();
      }
      this.safeButton()?.focus();
      announce(this.title, { politeness: 'assertive' });
    });
  }

  /**
   * Closes the dialog without reporting a choice.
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
   * @returns {HTMLButtonElement|null}
   */
  safeButton() {
    return this.renderRoot?.querySelector('[data-action="stay"] button') ?? null;
  }

  /**
   * Reports the chosen action and closes the dialog.
   *
   * @param {boolean} confirmed
   * @returns {void}
   */
  choose(confirmed) {
    this.dispatchEvent(
      new CustomEvent('cw-confirm-dialog-result', {
        detail: { confirmed },
        bubbles: true,
        composed: true,
      }),
    );
    this.close();
  }

  /**
   * Escape means "stay", which is the safe choice.
   *
   * @param {KeyboardEvent} event
   * @returns {void}
   */
  handleKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.choose(false);
    }
  }

  /**
   * @returns {import('lit').TemplateResult}
   */
  render() {
    return html`
      <dialog
        aria-labelledby="cw-confirm-dialog-title"
        aria-describedby="cw-confirm-dialog-message"
        @keydown=${this.handleKeydown}
      >
        <div class="content">
          <h2 id="cw-confirm-dialog-title">${this.title}</h2>
          ${this.message ? html`<p id="cw-confirm-dialog-message">${this.message}</p>` : nothing}
          <div class="actions">
            <fin-button data-action="stay" @click=${() => this.choose(false)}>
              ${msg('cw.leave-confirm.stay')}
            </fin-button>
            <fin-button data-action="leave" variant="danger" @click=${() => this.choose(true)}>
              ${msg('cw.leave-confirm.leave')}
            </fin-button>
          </div>
        </div>
      </dialog>
    `;
  }
}

if (!customElements.get('cw-confirm-dialog')) {
  customElements.define('cw-confirm-dialog', CwConfirmDialog);
}
