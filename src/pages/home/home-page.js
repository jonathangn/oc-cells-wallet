import 'fin-elements/fin-account-card';
import 'fin-elements/fin-alert';
import 'fin-elements/fin-button';
import 'fin-elements/fin-transaction-list';
import { css, html, nothing, unsafeCSS } from 'lit';
import { APP_VERSION } from '../../config/version.js';
import { accountsManager } from '../../data/accounts-manager.js';
import { isAbortError, transactionsManager } from '../../data/transactions-manager.js';
import { announce } from '../../shared/announcer.js';
import { CwPage } from '../../shared/cw-page.js';
import { msg } from '../../shared/i18n.js';
import { SELECTED_ACCOUNT_CHANNEL, resolveSelectedAccount } from '../../shared/selected-account.js';
import { subscribe } from '../../shared/session.js';
import '../../components/cw-transaction-detail/cw-transaction-detail.js';
import styles from './home-page.scss?inline';

const RECENT_LIMIT = 5;
const SKELETON_COUNT = 3;

/**
 * Dashboard: greeting, selectable account cards and the recent movements of the
 * selected account, with independent loading, empty and error states.
 */
export class HomePage extends CwPage {
  static titleKey = 'cw.accounts.title';

  static properties = {
    sessionState: { state: true },
    accountsState: { state: true },
    accounts: { state: true },
    selectedAccountId: { state: true },
    transactionsState: { state: true },
    transactions: { state: true },
  };

  static styles = css`
    ${unsafeCSS(styles)}
  `;

  constructor() {
    super();
    this.accountsManager = accountsManager;
    this.transactionsManager = transactionsManager;
    /** @type {ReturnType<typeof subscribe>|null} */
    this.__unsubscribeSession = null;
    this.sessionState = { authenticated: false, user: null, expiresAt: null };
    /** @type {'loading'|'ready'|'empty'|'error'} */
    this.accountsState = 'loading';
    /** @type {Array<Record<string, unknown>>} */
    this.accounts = [];
    /** @type {string|null} */
    this.selectedAccountId = null;
    /** @type {'idle'|'loading'|'ready'|'error'} */
    this.transactionsState = 'idle';
    /** @type {Array<Record<string, unknown>>} */
    this.transactions = [];
    /** @type {{accountId?: string}|null} */
    this.rememberedAccount = null;
    /** @type {AbortController|null} */
    this.__accountsController = null;
    /** @type {AbortController|null} */
    this.__transactionsController = null;
    this.__transactionsRequestId = 0;
    this.__hasPublishedSelection = false;
    /** @type {Map<string, {hide?: () => void}>} */
    this.__cards = new Map();
  }

  /**
   * Subscribes to the session, the remembered selection and the locale.
   *
   * @returns {void}
   */
  connectedCallback() {
    super.connectedCallback();
    this.__unsubscribeSession = subscribe((state) => {
      this.sessionState = state;
    });
    this.pageController.subscribe(SELECTED_ACCOUNT_CHANNEL, (value) => {
      this.handleRememberedAccount(value);
    });
  }

  /**
   * Removes subscriptions and cancels in-flight requests.
   *
   * @returns {void}
   */
  disconnectedCallback() {
    this.__unsubscribeSession?.();
    this.pageController.unsubscribe(SELECTED_ACCOUNT_CHANNEL);
    this.cancelRequests();
    super.disconnectedCallback();
  }

  /**
   * Loads the dashboard every time the page becomes active.
   *
   * @returns {void}
   */
  onPageEnter() {
    super.onPageEnter();
    this.loadAccounts();
  }

  /**
   * Cancels pending requests when the person leaves the page.
   *
   * @returns {void}
   */
  onPageLeave() {
    this.cancelRequests();
    super.onPageLeave();
  }

  /**
   * Aborts both in-flight requests.
   *
   * @returns {void}
   */
  cancelRequests() {
    this.__accountsController?.abort();
    this.__transactionsController?.abort();
    this.__accountsController = null;
    this.__transactionsController = null;
  }

  /**
   * Reacts to a selection published by another page, such as the account detail.
   *
   * @param {{accountId?: string}|null|undefined} value
   * @returns {void}
   */
  handleRememberedAccount(value) {
    this.rememberedAccount = value ? { accountId: value.accountId } : null;
    if (this.selectedAccountId || this.__hasPublishedSelection) {
      return;
    }
    if (this.accountsState === 'ready' || this.accountsState === 'empty') {
      this.applySelection();
    }
  }

  /**
   * Fetches the accounts and then the movements of the selected one.
   *
   * @returns {void}
   */
  loadAccounts() {
    this.__accountsController?.abort();
    const controller = new AbortController();
    this.__accountsController = controller;
    this.accountsState = 'loading';

    this.accountsManager
      .list({ signal: controller.signal })
      .then((accounts) => {
        if (controller.signal.aborted) {
          return;
        }
        this.accounts = accounts;
        if (accounts.length === 0) {
          this.accountsState = 'empty';
          this.transactionsState = 'idle';
          this.transactions = [];
          this.selectedAccountId = null;
          return;
        }
        this.accountsState = 'ready';
        this.applySelection();
      })
      .catch((error) => {
        if (isAbortError(error) || controller.signal.aborted) {
          return;
        }
        this.accountsState = 'error';
        this.accounts = [];
        this.transactionsState = 'idle';
        this.transactions = [];
      });
  }

  /**
   * Selects the remembered account, or the first one, and loads its movements.
   *
   * @returns {void}
   */
  applySelection() {
    const selected = resolveSelectedAccount(this.rememberedAccount, this.accounts);
    if (!selected) {
      return;
    }
    this.selectedAccountId = selected.id;
    this.publishSelection(selected.id);
    this.loadTransactions(selected.id);
  }

  /**
   * Publishes the selection so other pages can reuse it.
   *
   * @param {string} accountId
   * @returns {void}
   */
  publishSelection(accountId) {
    this.rememberedAccount = { accountId };
    this.__hasPublishedSelection = true;
    this.pageController.publish(SELECTED_ACCOUNT_CHANNEL, { accountId });
  }

  /**
   * Loads the recent movements of one account. Only the latest request may
   * update the list, so a slow response for a previous account is discarded.
   *
   * @param {string} accountId
   * @returns {void}
   */
  loadTransactions(accountId) {
    this.__transactionsController?.abort();
    const controller = new AbortController();
    this.__transactionsController = controller;
    const requestId = ++this.__transactionsRequestId;
    this.transactionsState = 'loading';

    this.transactionsManager
      .listByAccount(accountId, { limit: RECENT_LIMIT, signal: controller.signal })
      .then((transactions) => {
        if (controller.signal.aborted || requestId !== this.__transactionsRequestId) {
          return;
        }
        this.transactions = transactions;
        this.transactionsState = 'ready';
      })
      .catch((error) => {
        if (
          isAbortError(error) ||
          controller.signal.aborted ||
          requestId !== this.__transactionsRequestId
        ) {
          return;
        }
        this.transactions = [];
        this.transactionsState = 'error';
      });
  }

  /**
   * Handles a card selection. Reactivating the selected card keeps it selected;
   * other cards hand the selection over, so exactly one stays selected.
   *
   * @param {CustomEvent<{selected: boolean}>} event
   * @returns {void}
   */
  handleSelectedChange(event) {
    const card = event.target;
    if (!card || !this.selectedAccountId) {
      return;
    }
    if (!event.detail?.selected) {
      // A deselect attempt on the only selected card is ignored.
      card.selected = true;
      return;
    }
    const accountId = card.getAttribute('data-account-id');
    if (!accountId || accountId === this.selectedAccountId) {
      card.selected = true;
      return;
    }
    this.selectAccount(accountId);
  }

  /**
   * Switches the selection, publishes it, announces it and reloads movements.
   *
   * @param {string} accountId
   * @returns {void}
   */
  selectAccount(accountId) {
    const account = this.accounts.find((entry) => entry.id === accountId);
    if (!account) {
      return;
    }
    this.selectedAccountId = accountId;
    this.publishSelection(accountId);
    announce(msg('cw.accounts.announce.selected', { name: account.name }));
    this.loadTransactions(accountId);
  }

  /**
   * Retries only the movements after a partial failure.
   *
   * @returns {void}
   */
  retryTransactions() {
    if (this.selectedAccountId) {
      this.loadTransactions(this.selectedAccountId);
    }
  }

  /**
   * Opens the detail of a movement.
   *
   * @param {CustomEvent<{transaction: Record<string, unknown>}>} event
   * @returns {void}
   */
  handleTransactionSelect(event) {
    const origin = event.composedPath?.()[0] ?? event.target;
    this.renderRoot.querySelector('cw-transaction-detail')?.open(event.detail?.transaction ?? {}, {
      returnFocus: origin instanceof Element ? origin : null,
    });
  }

  /**
   * @returns {Record<string, unknown>|null}
   */
  get selectedAccount() {
    return this.accounts.find((account) => account.id === this.selectedAccountId) ?? null;
  }

  /**
   * @returns {string}
   */
  greeting() {
    const user = this.sessionState?.authenticated ? this.sessionState.user : null;
    return user ? msg('cw.accounts.greeting', { name: user.name }) : msg('cw.session.restoring');
  }

  /**
   * @returns {import('lit').TemplateResult}
   */
  renderAccounts() {
    if (this.accountsState === 'loading') {
      return html`
        <p role="status">${msg('cw.accounts.loading')}</p>
        <div class="accounts-grid">
          ${Array.from(
            { length: SKELETON_COUNT },
            () => html`<fin-account-card loading></fin-account-card>`,
          )}
        </div>
      `;
    }

    if (this.accountsState === 'empty') {
      return html`<p>${msg('cw.accounts.empty')}</p>`;
    }

    if (this.accountsState === 'error') {
      return html`
        <fin-alert variant="error" heading=${msg('cw.accounts.error')}>
          <fin-button @click=${() => this.loadAccounts()}> ${msg('cw.accounts.retry')} </fin-button>
        </fin-alert>
      `;
    }

    return html`
      <div class="accounts-grid">
        ${this.accounts.map(
          (account) => html`
            <fin-account-card
              data-account-id=${account.id}
              name=${account.name}
              type=${account.type}
              number=${account.number}
              balance=${account.balance}
              currency=${account.currency}
              selectable
              ?selected=${account.id === this.selectedAccountId}
              @fin-selected-change=${this.handleSelectedChange}
            ></fin-account-card>
          `,
        )}
      </div>
    `;
  }

  /**
   * @returns {import('lit').TemplateResult}
   */
  renderMovements() {
    if (this.accountsState !== 'ready') {
      return nothing;
    }

    return html`
      <section aria-labelledby="cw-accounts-movements-heading">
        <h2 id="cw-accounts-movements-heading">${msg('cw.accounts.movementsHeading')}</h2>
        <fin-transaction-list
          .transactions=${this.transactions}
          selectable
          ?loading=${this.transactionsState === 'loading'}
          error=${this.transactionsState === 'error' ? msg('cw.accounts.movementsError') : ''}
          @fin-transaction-select=${this.handleTransactionSelect}
          @fin-retry=${() => this.retryTransactions()}
        ></fin-transaction-list>
        ${
          this.selectedAccountId
            ? html`
                <a class="view-all" href="#!/accounts/${this.selectedAccountId}">
                  ${msg('cw.accounts.viewAll')}
                </a>
              `
            : nothing
        }
      </section>
    `;
  }

  /**
   * @returns {import('lit').TemplateResult}
   */
  render() {
    return html`
      <h1 tabindex="-1">${msg('cw.accounts.title')}</h1>
      <p class="greeting">${this.greeting()}</p>

      <section aria-labelledby="cw-accounts-accounts-heading">
        <h2 id="cw-accounts-accounts-heading">${msg('cw.accounts.accountsHeading')}</h2>
        ${this.renderAccounts()}
        <a class="transfer-link" href="#!/transfer">${msg('cw.accounts.transfer')}</a>
      </section>

      ${this.renderMovements()}

      <cw-transaction-detail></cw-transaction-detail>

      <footer>${msg('cw.home.version', { version: APP_VERSION })}</footer>
    `;
  }
}

if (!customElements.get('home-page')) {
  customElements.define('home-page', HomePage);
}
