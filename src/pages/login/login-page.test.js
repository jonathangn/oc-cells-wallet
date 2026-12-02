import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthError } from '../../data/auth-errors.js';
import en from '../../locales/en.json';
import es from '../../locales/es.json';
import { initI18n, resetI18n } from '../../shared/i18n.js';
import { resetRegistry } from '../../shared/registry.js';
import { resetSession } from '../../shared/session.js';
import { clearSessionMemory } from '../../shared/storage.js';

vi.mock('fin-elements/fin-otp-input', () => ({}));

class FakeOtpInput extends HTMLElement {
  constructor() {
    super();
    this.value = '';
    this.error = undefined;
    this.length = 6;
    this.label = '';
    this.hint = '';
    this.focus = vi.fn();
    this.clear = vi.fn(() => {
      this.value = '';
      this.error = undefined;
      this.focus();
    });
  }

  get disabled() {
    return this.hasAttribute('disabled');
  }

  set disabled(value) {
    this.toggleAttribute('disabled', Boolean(value));
  }
}

if (!customElements.get('fin-otp-input')) {
  customElements.define('fin-otp-input', FakeOtpInput);
}

const { LoginPage } = await import('./login-page.js');
void LoginPage;

function authManager(overrides = {}) {
  return {
    requestOtp: vi.fn(async () => ({
      challengeId: 'otp-1',
      maskedDestination: '+57 ••• ••• 1234',
      expiresInSeconds: 120,
      resendAfterSeconds: 30,
    })),
    verifyOtp: vi.fn(async () => ({
      accessToken: 'mock-token',
      expiresInSeconds: 900,
      user: { id: 'p-001', name: 'Ana Pérez' },
    })),
    resendOtp: vi.fn(async () => ({
      challengeId: 'otp-2',
      maskedDestination: '+57 ••• ••• 1234',
      expiresInSeconds: 120,
      resendAfterSeconds: 30,
    })),
    logout: vi.fn(async () => {}),
    ...overrides,
  };
}

function createPage({ auth = authManager(), params = {}, demoMode } = {}) {
  const page = document.createElement('login-page');
  page.authManager = auth;
  page.navigate = vi.fn();
  page.params = params;
  if (demoMode !== undefined) {
    page.demoMode = demoMode;
  }
  document.body.appendChild(page);
  page.onPageEnter();
  return page;
}

async function submitCode(page, code) {
  const otp = page.otpInput();
  otp.value = code;
  otp.dispatchEvent(new CustomEvent('fin-complete', { detail: { value: code } }));
}

async function useLanguage(language) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ es, en }))),
  );
  await initI18n({
    storage: { getItem: () => language, setItem: () => {} },
    navigatorLanguage: language,
  });
}

describe('login page', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="cw-announcer" aria-live="polite"></div>';
    document.documentElement.lang = 'es';
    sessionStorage.clear();
    clearSessionMemory();
    resetSession();
    resetRegistry();
    resetI18n();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('validates the document without calling the API and focuses the field', async () => {
    const auth = authManager();
    const page = createPage({ auth });
    await page.updateComplete;
    const input = page.documentInput().controlElement;
    const focus = vi.spyOn(input, 'focus');

    page.documentValue = '12ab';
    page.handleDocumentSubmit();
    await page.updateComplete;

    expect(auth.requestOtp).not.toHaveBeenCalled();
    expect(page.documentError).toContain('10 dígitos');
    await vi.waitFor(() => expect(focus).toHaveBeenCalled());
    expect(document.getElementById('cw-announcer').textContent).toContain('10 dígitos');
  });

  it('requests the code with the document and focuses the OTP field', async () => {
    const auth = authManager();
    const page = createPage({ auth });
    page.documentValue = '1000000001';

    page.handleDocumentSubmit();
    await vi.waitFor(() => expect(page.flowState.phase).toBe('code'));
    await page.updateComplete;

    expect(auth.requestOtp).toHaveBeenCalledWith('1000000001');
    expect(page.renderRoot.textContent).toContain('+57 ••• ••• 1234');
    expect(page.otpInput().focus).toHaveBeenCalled();
  });

  it('shows the loading state on the button while the code is requested', async () => {
    let resolveRequest;
    const auth = authManager();
    auth.requestOtp = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
    );
    const page = createPage({ auth });
    page.documentValue = '1000000001';

    page.handleDocumentSubmit();
    await page.updateComplete;

    const button = page.renderRoot.querySelector('form fin-button');
    expect(button.loading).toBe(true);
    expect(button.disabled).toBe(true);

    resolveRequest({
      challengeId: 'otp-1',
      maskedDestination: '+57 ••• ••• 1234',
      expiresInSeconds: 120,
      resendAfterSeconds: 30,
    });
    await vi.waitFor(() => expect(page.flowState.phase).toBe('code'));
  });

  it('submits the document with Enter', async () => {
    const auth = authManager();
    const page = createPage({ auth });
    page.documentValue = '1000000001';
    const preventDefault = vi.fn();

    page.handleDocumentKeydown({ key: 'Enter', preventDefault });
    await vi.waitFor(() => expect(auth.requestOtp).toHaveBeenCalledOnce());

    expect(preventDefault).toHaveBeenCalled();
  });

  it('starts the session and goes home with the correct code', async () => {
    const auth = authManager();
    const page = createPage({ auth });
    page.documentValue = '1000000001';
    page.handleDocumentSubmit();
    await vi.waitFor(() => expect(page.flowState.phase).toBe('code'));

    await submitCode(page, '123456');
    await vi.waitFor(() => expect(auth.verifyOtp).toHaveBeenCalledWith('otp-1', '123456'));

    expect(sessionStorage.getItem('cw:session')).toContain('Ana Pérez');
    expect(page.navigate).toHaveBeenCalledWith('home');
  });

  it('shows the invalid-code error, clears the field and announces it', async () => {
    const auth = authManager({
      verifyOtp: vi.fn().mockRejectedValue(new AuthError('invalid-code', { attemptsLeft: 2 })),
    });
    const page = createPage({ auth });
    page.documentValue = '1000000001';
    page.handleDocumentSubmit();
    await vi.waitFor(() => expect(page.flowState.phase).toBe('code'));

    await submitCode(page, '000000');
    await vi.waitFor(() => expect(page.otpError).toContain('Te quedan 2 intentos'));
    await page.updateComplete;

    expect(page.otpInput().clear).toHaveBeenCalled();
    expect(page.otpInput().focus).toHaveBeenCalled();
    expect(document.getElementById('cw-announcer').textContent).toContain('2 intentos');
  });

  it('blocks the field after too many attempts', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-01T12:00:00Z'));
    const auth = authManager({
      verifyOtp: vi
        .fn()
        .mockRejectedValue(new AuthError('too-many-attempts', { retryAfterSeconds: 3 })),
    });
    const page = createPage({ auth });
    page.documentValue = '1000000001';
    page.handleDocumentSubmit();
    await vi.advanceTimersByTimeAsync(0);
    await page.updateComplete;

    await submitCode(page, '000000');
    await vi.advanceTimersByTimeAsync(0);
    await page.updateComplete;

    expect(page.flowState.phase).toBe('blocked');
    expect(page.otpInput().disabled).toBe(true);
    expect(page.renderRoot.textContent).toContain('Demasiados intentos');

    const region = document.getElementById('cw-announcer');
    expect(region.textContent).toContain('Demasiados intentos');
    expect(region.getAttribute('role')).toBe('alert');

    await vi.advanceTimersByTimeAsync(3_000);
    await page.updateComplete;
    expect(page.flowState).toMatchObject({ phase: 'expired', expiredReason: 'blocked' });
    expect(page.renderRoot.textContent).toContain('Ya puedes pedir un código nuevo');
    expect(document.getElementById('cw-announcer').textContent).toContain(
      'Ya puedes pedir un código nuevo',
    );
  });

  it('shows the expired state with a new-code action', async () => {
    const auth = authManager({
      verifyOtp: vi.fn().mockRejectedValue(new AuthError('code-expired')),
    });
    const page = createPage({ auth });
    page.documentValue = '1000000001';
    page.handleDocumentSubmit();
    await vi.waitFor(() => expect(page.flowState.phase).toBe('code'));

    await submitCode(page, '123456');
    await vi.waitFor(() => expect(page.flowState.phase).toBe('expired'));
    await page.updateComplete;

    expect(page.renderRoot.textContent).toContain('El código venció');
    expect(page.renderRoot.textContent).toContain('Enviar un código nuevo');
    expect(document.getElementById('cw-announcer').textContent).toContain('El código venció');
  });

  it('returns to the document phase keeping the value and discarding the code', async () => {
    const auth = authManager();
    const page = createPage({ auth });
    page.documentValue = '1000000001';
    page.handleDocumentSubmit();
    await vi.waitFor(() => expect(page.flowState.phase).toBe('code'));

    page.handleChangeDocument();
    await page.updateComplete;

    expect(page.flowState).toMatchObject({ phase: 'document', challengeId: null });
    expect(page.documentValue).toBe('1000000001');
    expect(page.currentCode).toBe('');
    expect(page.documentInput().value).toBe('1000000001');
  });

  it('announces the resend countdown only at the start and the end', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-01T12:00:00Z'));
    const page = createPage();
    page.documentValue = '1000000001';
    page.handleDocumentSubmit();
    await vi.advanceTimersByTimeAsync(0);
    await page.updateComplete;

    expect(document.getElementById('cw-announcer').textContent).toContain(
      'Podrás reenviar en 30 segundos',
    );

    await vi.advanceTimersByTimeAsync(1_000);
    expect(document.getElementById('cw-announcer').textContent).toContain(
      'Podrás reenviar en 30 segundos',
    );

    await vi.advanceTimersByTimeAsync(29_000);
    await page.updateComplete;
    expect(document.getElementById('cw-announcer').textContent).toContain(
      'Ya puedes reenviar el código',
    );
  });

  it('enables resend after the wait and requests a new challenge', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-01T12:00:00Z'));
    const auth = authManager();
    const page = createPage({ auth });
    page.documentValue = '1000000001';
    page.handleDocumentSubmit();
    await vi.advanceTimersByTimeAsync(0);
    await page.updateComplete;

    const resendButton = Array.from(page.renderRoot.querySelectorAll('fin-button')).find((button) =>
      button.textContent.includes('Reenviar'),
    );
    expect(resendButton.disabled).toBe(true);

    await vi.advanceTimersByTimeAsync(30_000);
    await page.updateComplete;
    expect(resendButton.disabled).toBe(false);

    page.handleResend();
    await vi.advanceTimersByTimeAsync(0);
    await page.updateComplete;

    expect(auth.resendOtp).toHaveBeenCalledWith('otp-1');
    expect(page.flowState.challengeId).toBe('otp-2');
    expect(page.otpInput().focus).toHaveBeenCalled();
  });

  it('shows a server error, keeps the document and retries', async () => {
    const auth = authManager();
    auth.requestOtp = vi
      .fn()
      .mockRejectedValueOnce(new AuthError('server-error'))
      .mockResolvedValueOnce({
        challengeId: 'otp-1',
        maskedDestination: '+57 ••• ••• 1234',
        expiresInSeconds: 120,
        resendAfterSeconds: 30,
      });
    const page = createPage({ auth });
    page.documentValue = '1000000001';
    page.handleDocumentSubmit();
    await vi.waitFor(() => expect(page.flowState.phase).toBe('error'));
    await page.updateComplete;

    expect(page.renderRoot.textContent).toContain('El servicio no está disponible');
    expect(page.documentInput().value).toBe('1000000001');

    page.handleRetry();
    await vi.waitFor(() => expect(page.flowState.phase).toBe('code'));
    expect(auth.requestOtp).toHaveBeenCalledTimes(2);
  });

  it('shows and hides the demo notice', async () => {
    const withDemo = createPage();
    await withDemo.updateComplete;
    expect(withDemo.renderRoot.querySelector('fin-alert').heading).toBe('Modo demostración');
    expect(withDemo.renderRoot.textContent).toContain('1000000001');
    expect(withDemo.renderRoot.textContent).toContain('123456');

    document.body.innerHTML = '<div id="cw-announcer"></div>';
    const withoutDemo = createPage({ demoMode: false });
    await withoutDemo.updateComplete;
    expect(
      Array.from(withoutDemo.renderRoot.querySelectorAll('fin-alert')).some(
        (alert) => alert.heading === 'Modo demostración',
      ),
    ).toBe(false);
  });

  it('navigates to a valid redirect and falls back to home otherwise', async () => {
    const page = createPage();
    page.routes = [
      { name: 'home', path: '/' },
      { name: 'account-detail', path: '/accounts/:accountId' },
    ];
    const session = {
      user: { id: 'p-001', name: 'Ana Pérez' },
      accessToken: 'mock-token',
      expiresInSeconds: 900,
    };

    page.redirect = '/accounts/abc';
    page.handleAuthenticated(session);
    expect(page.navigate).toHaveBeenLastCalledWith('account-detail', { accountId: 'abc' });

    page.redirect = 'https://evil.example';
    page.handleAuthenticated(session);
    expect(page.navigate).toHaveBeenLastCalledWith('home');

    page.redirect = null;
    page.handleAuthenticated(session);
    expect(page.navigate).toHaveBeenLastCalledWith('home');
  });

  it('renders the expired-session notice in Spanish and English', async () => {
    const page = createPage({ params: { expired: '1' } });
    await page.updateComplete;
    expect(page.renderRoot.textContent).toContain('Tu sesión venció');

    document.body.innerHTML = '<div id="cw-announcer"></div>';
    await useLanguage('en');
    const english = createPage({ params: { expired: '1' } });
    await english.updateComplete;
    expect(english.renderRoot.textContent).toContain('Your session expired');
  });

  it('renders the document phase in English', async () => {
    await useLanguage('en');
    const page = createPage();
    await page.updateComplete;

    expect(page.renderRoot.querySelector('h1').textContent).toContain('Sign in to your account');
    expect(page.renderRoot.textContent).toContain('ID number');
  });
});
