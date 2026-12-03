import 'fin-elements/fin-alert';
import 'fin-elements/fin-amount-input';
import 'fin-elements/fin-button';
import 'fin-elements/fin-input';
import 'fin-elements/fin-select';
import 'fin-elements/fin-stepper';
import { navigate } from '@open-cells/core';
import { css, html, nothing, unsafeCSS } from 'lit';
import { accountsManager } from '../../data/accounts-manager.js';
import { beneficiariesManager } from '../../data/beneficiaries-manager.js';
import { transfersManager } from '../../data/transfers-manager.js';
import { isAbortError } from '../../data/transactions-manager.js';
import { announce } from '../../shared/announcer.js';
import { CwPage } from '../../shared/cw-page.js';
import { msg } from '../../shared/i18n.js';
import { release as releaseLeaveGuard, setLeaveGuard } from '../../shared/leave-guard.js';
import {
  createLeaveConfirmation,
  INTERCEPTED_NAVIGATION_CHANNEL,
} from '../../shared/leave-confirmation.js';
import { SELECTED_ACCOUNT_CHANNEL } from '../../shared/selected-account.js';
import '../../components/cw-confirm-dialog/cw-confirm-dialog.js';
import { createTransferFlow, formatTransferLimit, isEligibleSource } from './transfer-flow.js';
import styles from './transfer-page.scss?inline';

const STEP_KEYS = [
  'cw.transfer.steps.amount',
  'cw.transfer.steps.destination',
  'cw.transfer.steps.confirm',
];

/**
 * Location of the page inside the app, used to restore the hash after refusing
 * to leave.
 *
 * @returns {string}
 */
function currentHash() {
  return '#!/transfer';
}

/**
 * Masks an account number, keeping the last four digits.
 *
 * @param {string} number
 * @returns {string}
 */
function maskNumber(number) {
  return `•••• ${String(number ?? '').slice(-4)}`;
}

/**
 * Formats a COP amount.
 *
 * @param {string|number} amount
 * @returns {string}
 */
function formatMoney(amount) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

/**
 * Three-step transfer flow: amount and source, recipient, confirmation, then a
 * receipt. Holds the draft in memory only and guards the exit while it is unsent.
 */
export class TransferPage extends CwPage {
  static titleKey = 'cw.transfer.title';

  static properties = {
    dataState: { state: true },
    flowState: { state: true },
    accounts: { state: true },
    beneficiaries: { state: true },
  };

  static styles = css`
    ${unsafeCSS(styles)}
  `;

  constructor() {
    super();
    this.accountsManager = accountsManager;
    this.beneficiariesManager = beneficiariesManager;
    this.transfersManager = transfersManager;
    this.navigate = navigate;
    /** @type {'loading'|'ready'|'error'|'empty'} */
    this.dataState = 'loading';
    /** @type {Array<Record<string, unknown>>} */
    this.accounts = [];
    /** @type {Array<Record<string, unknown>>} */
    this.beneficiaries = [];
    /** @type {Record<string, unknown>|null} */
    this.flowState = null;
    /** @type {ReturnType<typeof createTransferFlow>|null} */
    this.flow = null;
    /** @type {AbortController|null} */
    this.__dataController = null;
    /** @type {ReturnType<typeof createLeaveConfirmation>|null} */
    this.__leaveHandler = null;
    /** @type {{accountId?: string}|null} */
    this.rememberedAccount = null;
    this.__focusStep = 0;
  }

  /**
   * Creates the flow and subscribes to the selection and intercepted navigations.
   *
   * @returns {void}
   */
  connectedCallback() {
    super.connectedCallback();
    this.flow = createTransferFlow({
      accounts: () => this.eligibleSources(),
      accountsManager: this.accountsManager,
      transfersManager: this.transfersManager,
    });
    this.flow.subscribe((state) => this.handleFlowUpdate(state));
    this.flowState = this.flow.getState();

    this.__leaveHandler = createLeaveConfirmation({
      pageName: 'transfer',
      currentHash,
      confirm: () => this.askBeforeLeaving(),
    });
    this.pageController.subscribe(INTERCEPTED_NAVIGATION_CHANNEL, (payload) => {
      void this.__leaveHandler?.(payload);
    });
    this.pageController.subscribe(SELECTED_ACCOUNT_CHANNEL, (value) => {
      this.rememberedAccount = value ? { accountId: value.accountId } : null;
      this.applyPreselection();
    });
  }

  /**
   * @returns {void}
   */
  disconnectedCallback() {
    this.__dataController?.abort();
    this.pageController.unsubscribe(INTERCEPTED_NAVIGATION_CHANNEL);
    this.pageController.unsubscribe(SELECTED_ACCOUNT_CHANNEL);
    releaseLeaveGuard('transfer');
    super.disconnectedCallback();
  }

  /**
   * Loads the accounts and beneficiaries on entry and preselects the remembered
   * account when it can be an origin.
   *
   * @returns {void}
   */
  onPageEnter() {
    super.onPageEnter();
    this.loadData();
  }

  /**
   * Cancels the pending load.
   *
   * @returns {void}
   */
  onPageLeave() {
    this.__dataController?.abort();
    super.onPageLeave();
  }

  /**
   * @returns {Array<Record<string, unknown>>}
   */
  eligibleSources() {
    return this.accounts.filter((account) => isEligibleSource(account));
  }

  /**
   * @returns {Array<{id: string, label: string}>}
   */
  steps() {
    return STEP_KEYS.map((key, index) => ({ id: `step-${index + 1}`, label: msg(key) }));
  }

  /**
   * Loads both lists in parallel; the form waits for both.
   *
   * @returns {void}
   */
  loadData() {
    this.__dataController?.abort();
    const controller = new AbortController();
    this.__dataController = controller;
    this.dataState = 'loading';

    Promise.all([
      this.accountsManager.list({ signal: controller.signal }),
      this.beneficiariesManager.list({ signal: controller.signal }),
    ])
      .then(([accounts, beneficiaries]) => {
        if (controller.signal.aborted) {
          return;
        }
        this.accounts = accounts;
        this.beneficiaries = beneficiaries;
        this.dataState = this.eligibleSources().length === 0 ? 'empty' : 'ready';
        this.applyPreselection();
      })
      .catch((error) => {
        if (isAbortError(error) || controller.signal.aborted) {
          return;
        }
        this.dataState = 'error';
      });
  }

  /**
   * Preselects the account published by the dashboard when it is eligible.
   *
   * @returns {void}
   */
  applyPreselection() {
    if (this.dataState !== 'ready' || !this.flow || !this.rememberedAccount?.accountId) {
      return;
    }
    const current = this.flow.getState();
    if (current.sourceAccountId) {
      return;
    }
    const account = this.accounts.find(
      (entry) => entry.id === this.rememberedAccount.accountId && isEligibleSource(entry),
    );
    if (account) {
      this.flow.setSource(account.id);
    }
  }

  /**
   * Mirrors the flow state, moves focus between steps and reacts to the result.
   *
   * @param {Record<string, unknown>} state
   * @returns {void}
   */
  handleFlowUpdate(state) {
    const previousStep = this.flowState?.step;
    const previousStage = this.flowState?.stage;
    this.flowState = state;

    if (state.step !== previousStep) {
      this.__focusStep = state.step;
      this.requestUpdate();
      this.updateComplete.then(() => this.focusStepHeading());
      if (state.stage === 'form') {
        this.announceStep();
      }
    }

    if (state.stage === 'done' && previousStage !== 'done') {
      releaseLeaveGuard('transfer');
      this.requestUpdate();
      this.updateComplete.then(() => this.focusResultTitle());
      announce(msg('cw.transfer.announce.success', { reference: state.result?.reference }));
    }

    this.syncGuard();
  }

  /**
   * Registers or releases the exit guard according to the draft.
   *
   * @returns {void}
   */
  syncGuard() {
    const state = this.flow?.getState();
    if (!state || state.stage !== 'form') {
      releaseLeaveGuard('transfer');
      return;
    }
    const hasDraft = Boolean(
      state.amount || state.sourceAccountId || state.destinationId || state.note,
    );
    if (hasDraft) {
      setLeaveGuard('transfer', () => {
        const next = this.flow?.getState();
        return Boolean(
          next &&
          next.stage === 'form' &&
          (next.amount || next.sourceAccountId || next.destinationId),
        );
      });
    } else {
      releaseLeaveGuard('transfer');
    }
  }

  /**
   * Announces the current step for assistive technology.
   *
   * @returns {void}
   */
  announceStep() {
    const state = this.flowState;
    if (!state) {
      return;
    }
    announce(
      msg('cw.transfer.announce.step', {
        current: state.step,
        total: STEP_KEYS.length,
        label: msg(STEP_KEYS[state.step - 1]),
      }),
    );
  }

  /**
   * Moves focus to the heading of the current step.
   *
   * @returns {void}
   */
  focusStepHeading() {
    const heading = this.renderRoot?.querySelector(`#cw-transfer-step-${this.__focusStep}-heading`);
    if (heading) {
      if (!heading.hasAttribute('tabindex')) {
        heading.setAttribute('tabindex', '-1');
      }
      heading.focus();
    }
  }

  /**
   * Moves focus to the result title.
   *
   * @returns {void}
   */
  focusResultTitle() {
    const heading = this.renderRoot?.querySelector('#cw-transfer-result-heading');
    if (heading) {
      if (!heading.hasAttribute('tabindex')) {
        heading.setAttribute('tabindex', '-1');
      }
      heading.focus();
    }
  }

  /**
   * Focuses the first invalid field after a failed attempt.
   *
   * @param {Record<string, string>} errors
   * @returns {void}
   */
  focusFirstError(errors) {
    const order = ['source', 'amount', 'destination'];
    const field = order.find((name) => errors[name]);
    if (!field) {
      return;
    }
    const target = this.renderRoot?.querySelector(`#cw-transfer-${field}`);
    if (!target) {
      return;
    }
    const control = target.shadowRoot?.querySelector('select, input') ?? target;
    control.focus?.();
  }

  /**
   * Opens the confirmation dialog and resolves with the person's choice.
   *
   * @returns {Promise<boolean>}
   */
  askBeforeLeaving() {
    const dialog = this.renderRoot?.querySelector('cw-confirm-dialog');
    if (!dialog) {
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      const listener = (event) => {
        this.removeEventListener('cw-confirm-dialog-result', listener);
        resolve(Boolean(event.detail?.confirmed));
      };
      this.addEventListener('cw-confirm-dialog-result', listener);
      dialog.open();
    });
  }

  /**
   * Handles "Continuar" on step 1 and 2.
   *
   * @returns {void}
   */
  handleNext() {
    const moved = this.flow?.next();
    if (!moved) {
      this.focusFirstError(this.flow?.getState().errors ?? {});
    }
  }

  /**
   * Handles "Atrás".
   *
   * @returns {void}
   */
  handleBack() {
    this.flow?.back();
  }

  /**
   * @param {CustomEvent<{index: number}>} event
   * @returns {void}
   */
  handleStepSelect(event) {
    const index = Number(event.detail?.index ?? 0);
    if (index < 0 || index >= (this.flowState?.step ?? 1) - 1) {
      return;
    }
    this.flow?.goToStep(index + 1);
  }

  /**
   * @param {CustomEvent<{value: string}>} event
   * @returns {void}
   */
  handleSourceChange(event) {
    this.flow?.setSource(event.detail?.value ?? '');
  }

  /**
   * @param {CustomEvent<{value: string}>} event
   * @returns {void}
   */
  handleAmountInput(event) {
    this.flow?.setAmount(String(event.detail?.value ?? ''));
  }

  /**
   * @param {CustomEvent<{value: string}>} event
   * @returns {void}
   */
  handleDestinationChange(event) {
    const raw = String(event.detail?.value ?? '');
    const [type, id] = raw.split(':');
    if (type && id) {
      this.flow?.setDestination(type, id);
    }
  }

  /**
   * @param {CustomEvent<{value: string}>} event
   * @returns {void}
   */
  handleNoteInput(event) {
    this.flow?.setNote(String(event.detail?.value ?? ''));
  }

  /**
   * Confirms the transfer once; the flow ignores repeated activations.
   *
   * @returns {void}
   */
  handleSubmit() {
    void this.flow?.submit();
  }

  /**
   * Retries after a network or server failure with the same key.
   *
   * @returns {void}
   */
  handleRetry() {
    void this.flow?.retry();
  }

  /**
   * Starts over after a successful transfer.
   *
   * @returns {void}
   */
  handleAgain() {
    releaseLeaveGuard('transfer');
    this.flow?.reset();
    this.requestUpdate();
  }

  /**
   * @param {Record<string, unknown>} account
   * @returns {string}
   */
  sourceLabel(account) {
    return `${account.name} · ${maskNumber(account.number)}`;
  }

  /**
   * @param {Record<string, unknown>} state
   * @returns {import('lit').TemplateResult}
   */
  renderStep1(state) {
    const sourceOptions = this.eligibleSources().map((account) => ({
      value: account.id,
      label: this.sourceLabel(account),
    }));
    return html`
      <h2 id="cw-transfer-step-1-heading" tabindex="-1">${msg('cw.transfer.step1.heading')}</h2>
      <fin-select
        id="cw-transfer-source"
        label=${msg('cw.transfer.source.label')}
        placeholder=${msg('cw.transfer.source.placeholder')}
        .options=${sourceOptions}
        .value=${state.sourceAccountId ?? ''}
        error=${state.errors.source ? msg(state.errors.source) : ''}
        @fin-input=${this.handleSourceChange}
      ></fin-select>
      <fin-amount-input
        id="cw-transfer-amount"
        label=${msg('cw.transfer.amount.label')}
        hint=${msg('cw.transfer.amount.hint', { min: formatMoney(1000) })}
        .value=${state.amount}
        error=${state.errors.amount ? msg(state.errors.amount, { limit: formatTransferLimit(5000000) }) : ''}
        @fin-input=${this.handleAmountInput}
      ></fin-amount-input>
      <div class="actions">
        <fin-button @click=${() => this.handleNext()}>${msg('cw.transfer.continue')}</fin-button>
      </div>
    `;
  }

  /**
   * @param {Record<string, unknown>} state
   * @returns {import('lit').TemplateResult}
   */
  renderStep2(state) {
    const own = this.accounts
      .filter((account) => account.id !== state.sourceAccountId)
      .map((account) => ({ value: `own:${account.id}`, label: this.sourceLabel(account) }));
    const beneficiaries = this.beneficiaries.map((beneficiary) => ({
      value: `beneficiary:${beneficiary.id}`,
      label: `${beneficiary.name} · ${maskNumber(beneficiary.accountNumber)}`,
    }));
    const selected =
      state.destinationType && state.destinationId
        ? `${state.destinationType}:${state.destinationId}`
        : '';
    return html`
      <h2 id="cw-transfer-step-2-heading" tabindex="-1">${msg('cw.transfer.step2.heading')}</h2>
      <fin-select
        id="cw-transfer-destination"
        label=${msg('cw.transfer.destination.label')}
        placeholder=${msg('cw.transfer.destination.placeholder')}
        .value=${selected}
        error=${state.errors.destination ? msg(state.errors.destination) : ''}
        @fin-input=${this.handleDestinationChange}
      >
        ${
          own.length
            ? html`<optgroup label=${msg('cw.transfer.destination.groupOwn')}>
                ${own.map((option) => html`<option value=${option.value}>${option.label}</option>`)}
              </optgroup>`
            : nothing
        }
        ${
          beneficiaries.length
            ? html`<optgroup label=${msg('cw.transfer.destination.groupBeneficiaries')}>
                ${beneficiaries.map(
                  (option) => html`<option value=${option.value}>${option.label}</option>`,
                )}
              </optgroup>`
            : nothing
        }
      </fin-select>
      <fin-input
        label=${msg('cw.transfer.note.label')}
        hint=${msg('cw.transfer.note.hint', { max: 40 })}
        maxlength="40"
        .value=${state.note}
        @fin-input=${this.handleNoteInput}
      ></fin-input>
      <div class="actions">
        <fin-button variant="secondary" @click=${() => this.handleBack()}>
          ${msg('cw.transfer.back')}
        </fin-button>
        <fin-button @click=${() => this.handleNext()}>${msg('cw.transfer.continue')}</fin-button>
      </div>
    `;
  }

  /**
   * @param {Record<string, unknown>} state
   * @returns {import('lit').TemplateResult}
   */
  renderStep3(state) {
    const source = this.accounts.find((account) => account.id === state.sourceAccountId);
    const destination =
      state.destinationType === 'own'
        ? this.accounts.find((account) => account.id === state.destinationId)
        : this.beneficiaries.find((beneficiary) => beneficiary.id === state.destinationId);
    const destinationNumber =
      state.destinationType === 'own' ? destination?.number : destination?.accountNumber;
    return html`
      <h2 id="cw-transfer-step-3-heading" tabindex="-1">${msg('cw.transfer.step3.heading')}</h2>
      <dl class="summary">
        <dt>${msg('cw.transfer.summary.source')}</dt>
        <dd>${source ? this.sourceLabel(source) : ''}</dd>
        <dt>${msg('cw.transfer.summary.destination')}</dt>
        <dd>${destination ? `${destination.name} · ${maskNumber(destinationNumber)}` : ''}</dd>
        <dt>${msg('cw.transfer.summary.amount')}</dt>
        <dd>${formatMoney(state.amount)}</dd>
        ${
          state.note
            ? html`<dt>${msg('cw.transfer.summary.note')}</dt>
                <dd>${state.note}</dd>`
            : nothing
        }
        <dt>${msg('cw.transfer.summary.date')}</dt>
        <dd>${msg('cw.transfer.countdown.today')}</dd>
      </dl>
      ${
        state.networkError
          ? html`
              <fin-alert variant="error" heading=${msg('cw.transfer.error.server')}>
                <fin-button @click=${() => this.handleRetry()}>
                  ${msg('cw.transfer.retry')}
                </fin-button>
              </fin-alert>
            `
          : nothing
      }
      <div class="actions">
        <fin-button variant="secondary" @click=${() => this.handleBack()}>
          ${msg('cw.transfer.back')}
        </fin-button>
        <fin-button
          ?loading=${state.sendState === 'submitting'}
          ?disabled=${state.sendState === 'submitting'}
          @click=${() => this.handleSubmit()}
        >
          ${msg('cw.transfer.confirm')}
        </fin-button>
      </div>
    `;
  }

  /**
   * @param {Record<string, unknown>} result
   * @returns {import('lit').TemplateResult}
   */
  renderResult(result) {
    return html`
      <fin-alert variant="success" heading=${msg('cw.transfer.success.title')}></fin-alert>
      <h2 id="cw-transfer-result-heading" tabindex="-1">
        ${msg('cw.transfer.success.message', {
          amount: formatMoney(result.amount),
          name: result.destination?.name ?? '',
        })}
      </h2>
      <dl class="summary">
        <dt>${msg('cw.transfer.success.reference')}</dt>
        <dd>${result.reference}</dd>
        <dt>${msg('cw.transfer.success.amount')}</dt>
        <dd>${formatMoney(result.amount)}</dd>
        <dt>${msg('cw.transfer.success.source')}</dt>
        <dd>${result.source?.name} · ${result.source?.number}</dd>
        <dt>${msg('cw.transfer.success.destination')}</dt>
        <dd>${result.destination?.name} · ${result.destination?.number}</dd>
      </dl>
      <div class="actions">
        <fin-button variant="secondary" @click=${() => this.handleAgain()}>
          ${msg('cw.transfer.again')}
        </fin-button>
        <a class="link" href="#!/">${msg('cw.transfer.toAccounts')}</a>
      </div>
    `;
  }

  /**
   * @returns {import('lit').TemplateResult}
   */
  renderBody() {
    if (this.dataState === 'loading') {
      return html` <p role="status">${msg('cw.transfer.loading')}</p> `;
    }

    if (this.dataState === 'error') {
      return html`
        <fin-alert variant="error" heading=${msg('cw.transfer.error')}>
          <fin-button @click=${() => this.loadData()}>${msg('cw.transfer.retry')}</fin-button>
        </fin-alert>
      `;
    }

    if (this.dataState === 'empty') {
      return html`
        <fin-alert variant="warning" heading=${msg('cw.transfer.noAccounts')}>
          <a class="link" href="#!/">${msg('cw.transfer.noAccountsLink')}</a>
        </fin-alert>
      `;
    }

    const state = this.flowState;
    if (!state) {
      return nothing;
    }

    if (state.stage === 'done' && state.result) {
      return this.renderResult(state.result);
    }

    return html`
      <fin-stepper
        .steps=${this.steps()}
        .current=${state.step - 1}
        @fin-step-select=${this.handleStepSelect}
      ></fin-stepper>
      ${state.step === 1 ? this.renderStep1(state) : nothing}
      ${state.step === 2 ? this.renderStep2(state) : nothing}
      ${state.step === 3 ? this.renderStep3(state) : nothing}
    `;
  }

  /**
   * @returns {import('lit').TemplateResult}
   */
  render() {
    const hasResult = this.flowState?.stage === 'done' && this.flowState?.result;
    return html`
      ${hasResult ? nothing : html`<h1 tabindex="-1">${msg('cw.transfer.title')}</h1>`}
      ${this.renderBody()}
      <cw-confirm-dialog></cw-confirm-dialog>
    `;
  }
}

if (!customElements.get('transfer-page')) {
  customElements.define('transfer-page', TransferPage);
}
