import 'fin-elements/fin-account-card';
import 'fin-elements/fin-alert';
import 'fin-elements/fin-button';
import 'fin-elements/fin-transaction-list';
import { css, html, nothing, unsafeCSS } from 'lit';
import { DataError } from '../../data/errors.js';
import { accountsManager } from '../../data/accounts-manager.js';
import { isAbortError, transactionsManager } from '../../data/transactions-manager.js';
import { announce } from '../../shared/announcer.js';
import { CwPage } from '../../shared/cw-page.js';
import { msg } from '../../shared/i18n.js';
import { SELECTED_ACCOUNT_CHANNEL } from '../../shared/selected-account.js';
import '../../components/cw-transaction-detail/cw-transaction-detail.js';
import styles from './account-detail-page.scss?inline';

const DETAIL_LIMIT = 50;

/**
 * Detail of one account with its most recent movements, reachable by link.
 */
export class AccountDetailPage extends CwPage {
  static titleKey = 'cw.accounts.title';

  static properties = {
    accountState: { state: true },
    account: { state: true },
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
    /** @type {'loading'|'ready'|'not-found'|'error'} */
    this.accountState = 'loading';
    /** @type {Record<string, unknown>|null} */
    this.account = null;
    /** @type {'idle'|'loading'|'ready'|'error'} */
    this.transactionsState = 'idle';
    /** @type {Array<Record<string, unknown>>} */
    this.transactions = [];
    /** @type {AbortController|null} */
    this.__accountController = null;
    /** @type {AbortController|null} */
    this.__transactionsController = null;
    this.__requestId = 0;
    /** @type {string|null} */
    this.__loadedAccountId = null;
  }

  /**
   * Loads the account whenever the route parameter changes, including a change
   * of `accountId` without leaving the page. `params` is a plain accessor, so it
   * never appears in Lit's changed map; the loaded id is compared instead.
   *
   * @param {Map<PropertyKey, unknown>} changed
   * @returns {void}
   */
  updated(changed) {
    super.updated(changed);
    if (this.accountId !== this.__loadedAccountId) {
      this.load();
    }
  }

  /**
   * @returns {string}
   */
  get accountId() {
    return String(this.params?.accountId ?? '');
  }

  /**
   * Loads on entry when nothing was loaded yet. A new navigation into the same
   * account reuses the manager cache instead of duplicating the first request
   * that `updated` already triggered.
   *
   * @returns {void}
   */
  onPageEnter() {
    super.onPageEnter();
    if (this.accountId !== this.__loadedAccountId) {
      this.load();
    }
  }

  /**
   * Cancels pending requests.
   *
   * @returns {void}
   */
  onPageLeave() {
    this.cancelRequests();
    super.onPageLeave();
  }

  /**
   * Aborts both requests.
   *
   * @returns {void}
   */
  cancelRequests() {
    this.__accountController?.abort();
    this.__transactionsController?.abort();
    this.__accountController = null;
    this.__transactionsController = null;
  }

  /**
   * Fetches the account and then its movements, discarding superseded responses.
   *
   * @returns {void}
   */
  load() {
    const accountId = this.accountId;
    if (!accountId) {
      this.accountState = 'not-found';
      this.__loadedAccountId = null;
      return;
    }
    this.__loadedAccountId = accountId;

    this.cancelRequests();
    const accountController = new AbortController();
    this.__accountController = accountController;
    const requestId = ++this.__requestId;
    this.accountState = 'loading';
    this.transactionsState = 'idle';
    this.transactions = [];

    this.accountsManager
      .get(accountId, { signal: accountController.signal })
      .then((account) => {
        if (accountController.signal.aborted || requestId !== this.__requestId) {
          return;
        }
        this.account = account;
        this.accountState = 'ready';
        this.syncTitle();
        this.pageController.publish(SELECTED_ACCOUNT_CHANNEL, { accountId: account.id });
        this.loadTransactions(account.id, requestId);
      })
      .catch((error) => {
        if (
          isAbortError(error) ||
          accountController.signal.aborted ||
          requestId !== this.__requestId
        ) {
          return;
        }
        this.account = null;
        this.accountState =
          error instanceof DataError && error.status === 404 ? 'not-found' : 'error';
      });
  }

  /**
   * Loads the movements of the account, up to the detail limit.
   *
   * @param {string} accountId
   * @param {number} requestId
   * @returns {void}
   */
  loadTransactions(accountId, requestId = this.__requestId) {
    const controller = new AbortController();
    this.__transactionsController = controller;
    this.transactionsState = 'loading';

    this.transactionsManager
      .listByAccount(accountId, { limit: DETAIL_LIMIT, signal: controller.signal })
      .then((transactions) => {
        if (controller.signal.aborted || requestId !== this.__requestId) {
          return;
        }
        this.transactions = transactions;
        this.transactionsState = 'ready';
      })
      .catch((error) => {
        if (isAbortError(error) || controller.signal.aborted || requestId !== this.__requestId) {
          return;
        }
        this.transactions = [];
        this.transactionsState = 'error';
      });
  }

  /**
   * Retries the movements only.
   *
   * @returns {void}
   */
  retryTransactions() {
    if (this.account?.id) {
      this.loadTransactions(this.account.id);
    }
  }

  /**
   * Retries the whole load after the account failed.
   *
   * @returns {void}
   */
  retryAccount() {
    this.load();
  }

  /**
   * Keeps `document.title` in sync with the account name.
   *
   * @returns {void}
   */
  syncTitle() {
    if (!this.isActivePage) {
      return;
    }
    document.title = this.account?.name
      ? `${this.account.name} · ${msg('cw.accounts.title')}`
      : msg('cw.accounts.title');
  }

  /**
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
   * Opens the dialog and announces it for assistive technology.
   *
   * @param {Record<string, unknown>} transaction
   * @returns {void}
   */
  openTransaction(transaction) {
    this.renderRoot.querySelector('cw-transaction-detail')?.open(transaction);
    announce(msg('cw.transaction-detail.title'));
  }

  /**
   * @returns {import('lit').TemplateResult}
   */
  renderContent() {
    if (this.accountState === 'not-found') {
      return html`
        <fin-alert variant="error" heading=${msg('cw.account-detail.notFound')}>
          <a href="#!/">${msg('cw.account-detail.back')}</a>
        </fin-alert>
      `;
    }

    if (this.accountState === 'error') {
      return html`
        <fin-alert variant="error" heading=${msg('cw.account-detail.error')}>
          <fin-button @click=${() => this.retryAccount()}> ${msg('cw.accounts.retry')} </fin-button>
        </fin-alert>
      `;
    }

    if (this.accountState === 'loading') {
      return html`
        <p role="status">${msg('cw.account-detail.loading')}</p>
        <fin-account-card loading></fin-account-card>
        <fin-transaction-list loading></fin-transaction-list>
      `;
    }

    const account = this.account ?? {};
    return html`
      <h1 tabindex="-1">${account.name}</h1>
      <fin-account-card
        name=${account.name}
        type=${account.type}
        number=${account.number}
        balance=${account.balance}
        currency=${account.currency}
      ></fin-account-card>

      <fin-transaction-list
        .transactions=${this.transactions}
        selectable
        ?loading=${this.transactionsState === 'loading'}
        error=${this.transactionsState === 'error' ? msg('cw.accounts.movementsError') : ''}
        @fin-transaction-select=${this.handleTransactionSelect}
        @fin-retry=${() => this.retryTransactions()}
      ></fin-transaction-list>

      <div class="links">
        <a class="transfer-link" href="#!/transfer">${msg('cw.accounts.transfer')}</a>
        <a class="back" href="#!/">${msg('cw.account-detail.back')}</a>
      </div>
    `;
  }

  /**
   * @returns {import('lit').TemplateResult}
   */
  render() {
    return html`
      ${this.accountState === 'ready' ? nothing : html`<h1 tabindex="-1">${msg('cw.accounts.title')}</h1>`}
      ${this.renderContent()}
      <cw-transaction-detail></cw-transaction-detail>
    `;
  }
}

if (!customElements.get('account-detail-page')) {
  customElements.define('account-detail-page', AccountDetailPage);
}
