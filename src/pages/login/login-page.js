import 'fin-elements/fin-alert';
import 'fin-elements/fin-button';
import 'fin-elements/fin-input';
import 'fin-elements/fin-otp-input';
import { navigate } from '@open-cells/core';
import { css, html, nothing, unsafeCSS } from 'lit';
import { getConfig } from '../../config/app-config.js';
import { DEMO_CODE, DEMO_DOCUMENT } from '../../config/demo.js';
import { authManager } from '../../data/auth-manager.js';
import { routes } from '../../router/routes.js';
import { announce } from '../../shared/announcer.js';
import { createCountdown, remainingSeconds } from '../../shared/countdown.js';
import { CwPage } from '../../shared/cw-page.js';
import { msg } from '../../shared/i18n.js';
import { resolveRedirect } from '../../shared/route-access.js';
import { start as startSession } from '../../shared/session.js';
import { createLoginFlow } from './login-flow.js';
import { isValidDocument } from './login-validation.js';
import styles from './login-page.scss?inline';

const CODE_PHASES = ['code', 'verifying', 'blocked', 'expired'];

/**
 * Public login page with the document and OTP phases.
 */
export class LoginPage extends CwPage {
  static titleKey = 'cw.login.title.document';

  static properties = {
    flowState: { state: true },
    demoMode: { state: true },
    documentError: { state: true },
    otpError: { state: true },
    resendRemaining: { state: true },
    blockRemaining: { state: true },
    sessionExpired: { state: true },
  };

  static styles = css`
    ${unsafeCSS(styles)}
  `;

  constructor() {
    super();
    this.authManager = authManager;
    this.now = () => Date.now();
    this.routes = routes;
    this.navigate = navigate;
    /** @type {ReturnType<typeof createLoginFlow>|null} */
    this.flow = null;
    this.flowState = null;
    this.documentValue = '';
    this.documentError = null;
    this.otpError = null;
    this.currentCode = '';
    this.resendRemaining = 0;
    this.blockRemaining = 0;
    this.sessionExpired = false;
    this.redirect = null;
    this.demoMode = getConfig().demoMode;
    /** @type {ReturnType<typeof createCountdown>[]} */
    this.__countdowns = [];
    this.__focusCode = false;
    this.__focusDocument = false;
    this.__focusHeading = false;
    this.__clearCode = false;
  }

  /**
   * Creates the flow once the element is connected.
   *
   * @returns {void}
   */
  connectedCallback() {
    super.connectedCallback();
    this.flow = createLoginFlow({
      authManager: this.authManager,
      now: () => this.now(),
      onChange: (state) => this.handleFlowChange(state),
      onAuthenticated: (session) => this.handleAuthenticated(session),
    });
    this.flowState = this.flow.getState();
  }

  /**
   * Stops countdowns when the page leaves the DOM.
   *
   * @returns {void}
   */
  disconnectedCallback() {
    this.stopCountdowns();
    super.disconnectedCallback();
  }

  /**
   * Reads the redirect and expired-session parameters set by the interceptor.
   *
   * @returns {void}
   */
  onPageEnter() {
    super.onPageEnter();
    this.redirect = typeof this.params?.redirect === 'string' ? this.params.redirect : null;
    this.sessionExpired = this.params?.expired === '1';
    this.requestUpdate();
  }

  /**
   * Keeps the document title in sync with the current phase.
   *
   * @returns {void}
   */
  syncTitle() {
    if (!this.isActivePage) {
      return;
    }
    document.title = this.titleText();
  }

  /**
   * Title for the current phase.
   *
   * @returns {string}
   */
  titleText() {
    const phase = this.flowState?.phase;
    const codePhase =
      CODE_PHASES.includes(phase) ||
      (phase === 'error' && this.flowState?.lastAction !== 'request');
    return msg(codePhase ? 'cw.login.title.code' : 'cw.login.title.document');
  }

  /**
   * Reacts to flow state changes: titles, countdowns, announcements and focus.
   *
   * @param {ReturnType<ReturnType<typeof createLoginFlow>['getState']>} state
   * @returns {void}
   */
  handleFlowChange(state) {
    const previous = this.flowState;
    this.flowState = state;
    this.syncTitle();

    const phaseChanged = !previous || previous.phase !== state.phase;

    if (state.phase === 'code' && (phaseChanged || previous?.challengeId !== state.challengeId)) {
      this.stopCountdowns();
      this.otpError = null;
      this.currentCode = '';
      this.startCodeCountdowns(state);
      const resent = Boolean(previous?.challengeId && previous.challengeId !== state.challengeId);
      announce(
        msg(resent ? 'cw.login.announce.resent' : 'cw.login.announce.code', {
          destination: state.maskedDestination,
          seconds: this.resendRemaining,
        }),
      );
      this.__focusCode = true;
    }

    if (state.phase === 'blocked' && phaseChanged) {
      this.stopCountdowns();
      this.startBlockCountdown(state);
      announce(msg('cw.login.announce.blocked', { seconds: this.blockRemaining }), {
        politeness: 'assertive',
      });
      this.__focusHeading = true;
    }

    if (state.phase === 'expired' && phaseChanged) {
      this.stopCountdowns();
      announce(
        msg(
          state.expiredReason === 'blocked'
            ? 'cw.login.announce.blockEnded'
            : 'cw.login.announce.expired',
        ),
      );
      this.__focusHeading = true;
    }

    if (state.phase === 'error' && phaseChanged) {
      this.stopCountdowns();
      announce(this.errorMessage(state.error), { politeness: 'assertive' });
      this.__focusHeading = true;
    }

    if (state.phase === 'document' && phaseChanged) {
      this.stopCountdowns();
      this.documentValue = state.document;
      this.documentError = null;
      this.__focusDocument = true;
    }

    if (state.phase === 'requesting' || state.phase === 'success') {
      this.stopCountdowns();
    }

    if (state.error?.code === 'invalid-code') {
      this.currentCode = '';
      this.otpError = this.invalidCodeMessage(state.error.attemptsLeft);
      announce(this.otpError, { politeness: 'assertive' });
      this.__clearCode = true;
    }

    this.requestUpdate();
  }

  /**
   * Starts the resend and code-expiry countdowns.
   *
   * @param {{expiresAt: number|null, resendAt: number|null}} state
   * @returns {void}
   */
  startCodeCountdowns(state) {
    if (!state.expiresAt || !state.resendAt) {
      return;
    }
    this.resendRemaining = remainingSeconds(state.resendAt, this.now());

    const resend = createCountdown({
      deadline: state.resendAt,
      now: () => this.now(),
      onTick: (remaining) => {
        this.resendRemaining = remaining;
        this.requestUpdate();
      },
      onEnd: () => {
        this.resendRemaining = 0;
        this.requestUpdate();
        announce(msg('cw.login.announce.resendReady'));
      },
    });
    resend.start();
    this.__countdowns.push(resend);

    const expiry = createCountdown({
      deadline: state.expiresAt,
      now: () => this.now(),
      onEnd: () => this.flow?.expireCode(),
    });
    expiry.start();
    this.__countdowns.push(expiry);
  }

  /**
   * Starts the block countdown.
   *
   * @param {{retryAt: number|null}} state
   * @returns {void}
   */
  startBlockCountdown(state) {
    if (!state.retryAt) {
      return;
    }
    this.blockRemaining = remainingSeconds(state.retryAt, this.now());
    const block = createCountdown({
      deadline: state.retryAt,
      now: () => this.now(),
      onTick: (remaining) => {
        this.blockRemaining = remaining;
        this.requestUpdate();
      },
      onEnd: () => {
        this.blockRemaining = 0;
        this.flow?.releaseBlock();
      },
    });
    block.start();
    this.__countdowns.push(block);
  }

  /**
   * Stops every active countdown.
   *
   * @returns {void}
   */
  stopCountdowns() {
    for (const countdown of this.__countdowns) {
      countdown.stop();
    }
    this.__countdowns = [];
  }

  /**
   * Starts the session and navigates to the requested destination.
   *
   * @param {{user: {id: string, name: string}, accessToken: string, expiresInSeconds: number}} session
   * @returns {void}
   */
  handleAuthenticated(session) {
    startSession({
      user: session.user,
      accessToken: session.accessToken,
      expiresInSeconds: session.expiresInSeconds,
    });
    announce(msg('cw.login.announce.success', { name: session.user.name }));
    const destination = resolveRedirect(this.redirect ?? '', this.routes);
    if (destination) {
      this.navigate(destination.page, destination.params);
    } else {
      this.navigate('home');
    }
  }

  /**
   * Validates the document before calling the API.
   *
   * @param {Event} [event]
   * @returns {void}
   */
  handleDocumentSubmit(event) {
    event?.preventDefault();
    if (
      !this.flow ||
      this.flowState.phase === 'requesting' ||
      this.flowState.phase === 'verifying'
    ) {
      return;
    }
    if (!isValidDocument(this.documentValue)) {
      this.documentError = msg('cw.login.document.invalid');
      this.__focusDocument = true;
      announce(this.documentError, { politeness: 'assertive' });
      this.requestUpdate();
      return;
    }
    this.documentError = null;
    this.otpError = null;
    this.flow.submitDocument(this.documentValue);
  }

  /**
   * Submits the document with Enter from the field.
   *
   * @param {KeyboardEvent} event
   * @returns {void}
   */
  handleDocumentKeydown(event) {
    if (event.key === 'Enter' && this.flowState?.phase === 'document') {
      event.preventDefault();
      this.handleDocumentSubmit();
    }
  }

  /**
   * @param {CustomEvent<{value: string}>} event
   * @returns {void}
   */
  handleDocumentInput(event) {
    this.documentValue = event.detail?.value ?? '';
    if (this.documentError) {
      this.documentError = null;
      this.requestUpdate();
    }
  }

  /**
   * @param {CustomEvent<{value: string}>} event
   * @returns {void}
   */
  handleOtpInput(event) {
    this.currentCode = event.detail?.value ?? '';
    if (this.otpError) {
      this.otpError = null;
      this.requestUpdate();
    }
  }

  /**
   * @param {CustomEvent<{value: string}>} event
   * @returns {void}
   */
  handleOtpComplete(event) {
    this.currentCode = event.detail?.value ?? '';
    this.flow?.submitCode(this.currentCode);
  }

  /**
   * @returns {void}
   */
  handleResend() {
    this.flow?.resend();
  }

  /**
   * @returns {void}
   */
  handleNewCode() {
    this.flow?.resend();
  }

  /**
   * @returns {void}
   */
  handleChangeDocument() {
    this.documentValue = this.flowState?.document ?? this.documentValue;
    this.currentCode = '';
    this.otpError = null;
    this.flow?.backToDocument();
  }

  /**
   * @returns {void}
   */
  handleRetry() {
    this.flow?.retry(this.currentCode);
  }

  /**
   * Finds the document field after a render.
   *
   * @returns {HTMLElement|null}
   */
  documentInput() {
    return this.renderRoot?.querySelector('fin-input') ?? null;
  }

  /**
   * Finds the OTP field after a render.
   *
   * @returns {HTMLElement|null}
   */
  otpInput() {
    return this.renderRoot?.querySelector('fin-otp-input') ?? null;
  }

  /**
   * Focuses the document field's internal input.
   *
   * @returns {void}
   */
  focusDocument() {
    const field = this.documentInput();
    if (!field) {
      return;
    }
    const focusControl = () => {
      const control = field.controlElement ?? field;
      control.focus();
    };
    if (field.updateComplete?.then) {
      field.updateComplete.then(focusControl);
    } else {
      focusControl();
    }
  }

  /**
   * Focuses the OTP field after its internal input renders.
   *
   * @returns {void}
   */
  focusCode() {
    const otp = this.otpInput();
    if (!otp) {
      return;
    }
    if (otp.updateComplete?.then) {
      otp.updateComplete.then(() => otp.focus());
    } else {
      otp.focus();
    }
  }

  /**
   * Message for an invalid code.
   *
   * @param {number} [attempts]
   * @returns {string}
   */
  invalidCodeMessage(attempts = 0) {
    return attempts === 1
      ? msg('cw.login.code.invalidOne')
      : msg('cw.login.code.invalid', { attempts });
  }

  /**
   * Message for a network or server failure.
   *
   * @param {{code?: string}|null} error
   * @returns {string}
   */
  errorMessage(error) {
    if (['network-error', 'timeout', 'server-error'].includes(error?.code)) {
      return msg(`cw.errors.${error.code}`);
    }
    return msg('cw.login.error.generic');
  }

  /**
   * Applies focus and clearing after the phase rendered.
   *
   * @param {Map<PropertyKey, unknown>} changed
   * @returns {void}
   */
  updated(changed) {
    super.updated(changed);
    if (this.__focusCode) {
      this.__focusCode = false;
      this.focusCode();
    }
    if (this.__focusDocument) {
      this.__focusDocument = false;
      this.focusDocument();
    }
    if (this.__clearCode) {
      this.__clearCode = false;
      this.otpInput()?.clear();
    }
    if (this.__focusHeading) {
      this.__focusHeading = false;
      this.focusHeading();
    }
  }

  /**
   * Renders the current phase.
   *
   * @returns {import('lit').TemplateResult|typeof nothing}
   */
  renderPhase() {
    const state = this.flowState;
    if (!state) {
      return nothing;
    }
    if (state.phase === 'document') {
      return this.renderDocument();
    }
    if (state.phase === 'requesting') {
      return state.lastAction === 'resend'
        ? this.renderCode({ resending: true })
        : this.renderDocument({ submitting: true });
    }
    if (state.phase === 'code') {
      return this.renderCode();
    }
    if (state.phase === 'verifying') {
      return this.renderCode({ verifying: true });
    }
    if (state.phase === 'blocked') {
      return this.renderCode({ blocked: true });
    }
    if (state.phase === 'expired') {
      return this.renderExpired();
    }
    if (state.phase === 'error') {
      return this.renderError();
    }
    if (state.phase === 'success') {
      return html`<p role="status">${msg('cw.login.code.success')}</p>`;
    }
    return nothing;
  }

  /**
   * Renders the document form.
   *
   * @param {{submitting?: boolean}} [options]
   * @returns {import('lit').TemplateResult}
   */
  renderDocument({ submitting = false } = {}) {
    return html`
      <form
        class="phase"
        novalidate
        @submit=${this.handleDocumentSubmit}
        @keydown=${this.handleDocumentKeydown}
      >
        <fin-input
          label=${msg('cw.login.document.label')}
          hint=${msg('cw.login.document.hint')}
          autocomplete="username"
          inputmode="numeric"
          maxlength="10"
          .value=${this.documentValue}
          .error=${this.documentError ?? undefined}
          @fin-input=${this.handleDocumentInput}
        ></fin-input>
        <fin-button type="submit" ?loading=${submitting} ?disabled=${submitting}>
          ${msg('cw.login.document.continue')}
        </fin-button>
      </form>
    `;
  }

  /**
   * Renders the OTP phase.
   *
   * @param {{verifying?: boolean, resending?: boolean, blocked?: boolean}} [options]
   * @returns {import('lit').TemplateResult}
   */
  renderCode({ verifying = false, resending = false, blocked = false } = {}) {
    const state = this.flowState;
    const canResend = state.phase === 'code' && Boolean(this.flow?.canResend());
    const disabled = verifying || resending || blocked;
    return html`
      <div class="phase">
        <p class="destination">
          ${msg('cw.login.code.sent', { destination: state.maskedDestination })}
        </p>
        <fin-otp-input
          label=${msg('cw.login.code.label')}
          hint=${msg('cw.login.code.hint')}
          .length=${6}
          .value=${this.currentCode}
          .error=${this.otpError ?? undefined}
          ?disabled=${disabled}
          @fin-input=${this.handleOtpInput}
          @fin-complete=${this.handleOtpComplete}
        ></fin-otp-input>
        ${
          blocked
            ? html`
                <fin-alert variant="warning">
                  ${msg('cw.login.code.blocked')}
                  <span class="seconds" aria-hidden="true">${this.blockRemaining}s</span>
                </fin-alert>
              `
            : nothing
        }
        <div class="actions">
          <fin-button
            variant="secondary"
            ?loading=${resending}
            ?disabled=${resending || verifying || blocked || !canResend}
            @click=${this.handleResend}
          >
            ${msg('cw.login.code.resend')}
            ${
              !canResend && !blocked && state.phase === 'code'
                ? html`<span aria-hidden="true">(${this.resendRemaining}s)</span>`
                : nothing
            }
          </fin-button>
          <fin-button variant="ghost" @click=${this.handleChangeDocument}>
            ${msg('cw.login.code.change')}
          </fin-button>
        </div>
      </div>
    `;
  }

  /**
   * Renders the expired or blocked-ended state.
   *
   * @returns {import('lit').TemplateResult}
   */
  renderExpired() {
    const state = this.flowState;
    const message =
      state.expiredReason === 'blocked'
        ? msg('cw.login.code.blockEnded')
        : msg('cw.login.code.expired');
    const canResend = Boolean(this.flow?.canResend());
    return html`
      <div class="phase">
        <fin-alert variant="warning">${message}</fin-alert>
        <div class="actions">
          <fin-button ?disabled=${!canResend} @click=${this.handleNewCode}>
            ${msg('cw.login.code.newCode')}
            ${
              !canResend
                ? html`<span aria-hidden="true">(${this.resendRemaining}s)</span>`
                : nothing
            }
          </fin-button>
          <fin-button variant="ghost" @click=${this.handleChangeDocument}>
            ${msg('cw.login.code.change')}
          </fin-button>
        </div>
      </div>
    `;
  }

  /**
   * Renders the network/server error and the preserved phase data.
   *
   * @returns {import('lit').TemplateResult}
   */
  renderError() {
    const state = this.flowState;
    return html`
      <fin-alert variant="error" heading=${msg('cw.login.error.title')}>
        ${this.errorMessage(state.error)}
        <fin-button variant="secondary" @click=${this.handleRetry}>
          ${msg('cw.login.error.retry')}
        </fin-button>
      </fin-alert>
      ${
        state.lastAction === 'request' || state.error?.action === 'request'
          ? this.renderDocument()
          : this.renderCode()
      }
    `;
  }

  /**
   * Renders the page.
   *
   * @returns {import('lit').TemplateResult}
   */
  render() {
    return html`
      <section class="login" aria-labelledby="cw-login-title">
        <div class="login__card">
          <h1 id="cw-login-title" tabindex="-1">${this.titleText()}</h1>
          ${
            this.sessionExpired
              ? html`<fin-alert variant="warning">${msg('cw.session.expired')}</fin-alert>`
              : nothing
          }
          ${
            this.demoMode
              ? html`
                  <fin-alert variant="info" heading=${msg('cw.login.demo.title')}>
                    ${msg('cw.login.demo.message', {
                      document: DEMO_DOCUMENT,
                      code: DEMO_CODE,
                    })}
                  </fin-alert>
                `
              : nothing
          }
          ${this.renderPhase()}
        </div>
      </section>
    `;
  }
}

if (!customElements.get('login-page')) {
  customElements.define('login-page', LoginPage);
}
