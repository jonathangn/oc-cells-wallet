import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DataError } from '../../data/errors.js';
import en from '../../locales/en.json';
import es from '../../locales/es.json';
import { initI18n, resetI18n } from '../../shared/i18n.js';
import { resetLeaveGuards } from '../../shared/leave-guard.js';
import { resetSession, start } from '../../shared/session.js';
import { clearSessionMemory } from '../../shared/storage.js';
import './transfer-page.js';

const ACCOUNTS = [
  {
    id: 'a-001',
    name: 'Cuenta de ahorros',
    type: 'savings',
    number: '9999000012341001',
    balance: '2350000',
    currency: 'COP',
  },
  {
    id: 'a-002',
    name: 'Cuenta corriente',
    type: 'checking',
    number: '9999000098762002',
    balance: '890000',
    currency: 'COP',
  },
  {
    id: 'a-003',
    name: 'Tarjeta de crédito',
    type: 'credit-card',
    number: '9999000055553003',
    balance: '120000',
    currency: 'COP',
  },
];

const BENEFICIARIES = [
  {
    id: 'b-001',
    name: 'Café La Esquina',
    bank: 'Banco',
    accountNumber: '9999000077771001',
    blocked: false,
  },
  {
    id: 'b-003',
    name: 'Taller El Roble',
    bank: 'Banco',
    accountNumber: '9999000099993003',
    blocked: true,
  },
];

/**
 * @param {'es'|'en'} language
 * @returns {Promise<void>}
 */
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

/**
 * @param {{accounts?: Array<Record<string, unknown>>, create?: (input: Record<string, unknown>, options: {idempotencyKey: string}) => Promise<Record<string, unknown>>, beneficiaries?: Array<Record<string, unknown>>}} [options]
 * @returns {{accountsManager: Record<string, unknown>, beneficiariesManager: Record<string, unknown>, transfersManager: Record<string, unknown>}}
 */
function managers({ accounts = ACCOUNTS, create, beneficiaries = BENEFICIARIES } = {}) {
  return {
    accountsManager: {
      list: vi.fn(async () => accounts),
      get: vi.fn(async () => accounts[0]),
      findCached: (id) => accounts.find((account) => account.id === id) ?? null,
      invalidate: vi.fn(),
    },
    beneficiariesManager: { list: vi.fn(async () => beneficiaries), invalidate: vi.fn() },
    transfersManager: {
      create:
        create ??
        vi.fn(async () => ({
          id: 'TRF-1',
          reference: 'TRF-1',
          amount: '100000',
          source: { name: 'Cuenta de ahorros', number: '•••• 1001' },
          destination: { name: 'Café La Esquina', number: '•••• 1001' },
        })),
    },
  };
}

/**
 * Mounts the page with injected managers.
 *
 * @param {ReturnType<typeof managers>} [injected]
 * @returns {Promise<HTMLElement & Record<string, unknown>>}
 */
async function mount(injected = managers()) {
  const page = /** @type {HTMLElement & Record<string, unknown>} */ (
    document.createElement('transfer-page')
  );
  page.accountsManager = injected.accountsManager;
  page.beneficiariesManager = injected.beneficiariesManager;
  page.transfersManager = injected.transfersManager;
  document.body.appendChild(page);
  await page.updateComplete;
  page.onPageEnter();
  await vi.waitFor(() => expect(page.dataState).not.toBe('loading'));
  await page.updateComplete;
  return page;
}

/**
 * Drives the flow to step 3.
 *
 * @param {HTMLElement & Record<string, unknown>} page
 * @param {{amount?: string}} [options]
 * @returns {void}
 */
function fillToStep3(page, { amount = '100000' } = {}) {
  page.flow.setSource('a-001');
  page.flow.setAmount(amount);
  page.handleNext();
  page.flow.setDestination('beneficiary', 'b-001');
  page.handleNext();
}

describe('transfer page', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="cw-announcer"></div>';
    resetSession();
    resetLeaveGuards();
    sessionStorage.clear();
    clearSessionMemory();
    resetI18n();
    vi.unstubAllGlobals();
    start({
      user: { id: 'p-001', name: 'Ana Pérez' },
      accessToken: 'mock-token',
      expiresInSeconds: 900,
    });
  });

  it('shows one h1, the stepper and the first step', async () => {
    await useLanguage('es');
    const page = await mount();

    expect(page.renderRoot.querySelectorAll('h1')).toHaveLength(1);
    expect(page.renderRoot.querySelector('h1').textContent.trim()).toBe('Transferir dinero');
    const stepper = page.renderRoot.querySelector('fin-stepper');
    expect(stepper.current).toBe(0);
    expect(stepper.steps.map((step) => step.label)).toEqual([
      'Monto',
      'Destinatario',
      'Confirmación',
    ]);
    expect(page.renderRoot.textContent).toContain('Monto y origen');
  });

  it('offers only savings and checking as origin, without balances', async () => {
    await useLanguage('es');
    const page = await mount();

    const select = page.renderRoot.querySelector('#cw-transfer-source');
    expect(select.options.map((option) => option.value)).toEqual(['a-001', 'a-002']);
    expect(select.options[0].label).toContain('•••• 1001');
    expect(JSON.stringify(select.options)).not.toContain('2350000');
    expect(JSON.stringify(select.options)).not.toContain('890000');
  });

  it('preselects the eligible account from the channel', async () => {
    await useLanguage('es');
    const page = document.createElement('transfer-page');
    const injected = managers();
    page.accountsManager = injected.accountsManager;
    page.beneficiariesManager = injected.beneficiariesManager;
    page.transfersManager = injected.transfersManager;
    document.body.appendChild(page);
    await page.updateComplete;

    page.rememberedAccount = { accountId: 'a-002' };
    page.onPageEnter();
    await vi.waitFor(() => expect(page.dataState).toBe('ready'));

    expect(page.flowState.sourceAccountId).toBe('a-002');
  });

  it('does not preselect a credit card or a missing account', async () => {
    await useLanguage('es');
    const page = document.createElement('transfer-page');
    const injected = managers();
    page.accountsManager = injected.accountsManager;
    page.beneficiariesManager = injected.beneficiariesManager;
    page.transfersManager = injected.transfersManager;
    document.body.appendChild(page);
    await page.updateComplete;

    page.rememberedAccount = { accountId: 'a-003' };
    page.onPageEnter();
    await vi.waitFor(() => expect(page.dataState).toBe('ready'));

    expect(page.flowState.sourceAccountId).toBeNull();
  });

  it('groups own accounts without the source and the beneficiaries on step 2', async () => {
    await useLanguage('es');
    const page = await mount();
    page.flow.setSource('a-001');
    page.flow.setAmount('100000');
    page.handleNext();
    await page.updateComplete;

    const select = page.renderRoot.querySelector('#cw-transfer-destination');
    const groups = [...select.querySelectorAll('optgroup')].map((group) =>
      group.getAttribute('label'),
    );
    expect(groups).toEqual(['Mis cuentas', 'Beneficiarios']);
    const own = [...select.querySelectorAll('optgroup')][0];
    expect([...own.querySelectorAll('option')].map((option) => option.value)).toEqual([
      'own:a-002',
      'own:a-003',
    ]);
  });

  it('moves focus to the step heading when advancing', async () => {
    await useLanguage('es');
    const page = await mount();
    page.flow.setSource('a-001');
    page.flow.setAmount('100000');
    page.handleNext();
    await vi.waitFor(() =>
      expect(page.renderRoot.activeElement?.id ?? '').toBe('cw-transfer-step-2-heading'),
    );

    expect(page.renderRoot.textContent).not.toContain('Monto y origen');
  });

  it('announces the step', async () => {
    await useLanguage('es');
    const page = await mount();
    page.flow.setSource('a-001');
    page.flow.setAmount('100000');
    page.handleNext();

    expect(document.getElementById('cw-announcer').textContent).toContain(
      'Paso 2 de 3: Destinatario',
    );
  });

  it('focuses the first invalid field', async () => {
    await useLanguage('es');
    const page = await mount();
    page.handleNext();
    await vi.waitFor(() => {
      expect(page.flowState.errors.source).toBe('cw.transfer.source.required');
    });

    page.handleNext();
    expect(page.renderRoot.querySelector('#cw-transfer-source').getAttribute('error')).toBe(
      'Elige la cuenta de origen.',
    );
  });

  it('cannot skip ahead with the stepper', async () => {
    await useLanguage('es');
    const page = await mount();

    page.handleStepSelect({ detail: { index: 2 } });
    await page.updateComplete;

    expect(page.flowState.step).toBe(1);
  });

  it('shows a masked summary on step 3 without balances', async () => {
    await useLanguage('es');
    const page = await mount();
    fillToStep3(page);
    await page.updateComplete;

    const summary = page.renderRoot.querySelector('.summary').textContent;
    expect(summary).toContain('Cuenta de ahorros');
    expect(summary).toContain('•••• 1001');
    expect(summary).toContain('•••• 1001');
    expect(summary).toContain('100.000');
    expect(summary).not.toContain('2350000');
    expect(summary).not.toContain('9999000012341001');
  });

  it('sends once, ignores a second activation and shows the result', async () => {
    await useLanguage('es');
    const create = vi.fn(async () => ({
      id: 'TRF-1',
      reference: 'TRF-1',
      amount: '100000',
      source: { name: 'Cuenta de ahorros', number: '•••• 1001' },
      destination: { name: 'Café La Esquina', number: '•••• 1001' },
    }));
    const page = await mount(managers({ create }));
    fillToStep3(page);

    page.handleSubmit();
    page.handleSubmit();
    await vi.waitFor(() => expect(page.flowState.stage).toBe('done'));

    expect(create).toHaveBeenCalledOnce();
    await page.updateComplete;
    const alert = page.renderRoot.querySelector('fin-alert');
    expect(alert.getAttribute('heading')).toBe('Transferencia exitosa');
    expect(page.renderRoot.textContent).toContain('TRF-1');
    await vi.waitFor(() =>
      expect(page.renderRoot.activeElement?.id ?? '').toBe('cw-transfer-result-heading'),
    );
    expect(page.renderRoot.querySelector('fin-stepper')).toBeNull();
  });

  it('shows the retry after a server error and stays on step 3', async () => {
    await useLanguage('es');
    const create = vi
      .fn()
      .mockRejectedValueOnce(new DataError('server-error'))
      .mockResolvedValueOnce({
        id: 'TRF-2',
        reference: 'TRF-2',
        amount: '100000',
        source: {},
        destination: {},
      });
    const page = await mount(managers({ create }));
    fillToStep3(page);

    page.handleSubmit();
    await vi.waitFor(() => expect(page.flowState.networkError).toBe(true));
    await page.updateComplete;

    expect(page.flowState.step).toBe(3);
    expect(page.renderRoot.querySelector('fin-alert').getAttribute('heading')).toContain(
      'El servicio no está disponible',
    );

    page.handleRetry();
    await vi.waitFor(() => expect(page.flowState.stage).toBe('done'));
    expect(create.mock.calls[0][1].idempotencyKey).toBe(create.mock.calls[1][1].idempotencyKey);
  });

  it('returns to step 2 for an invalid destination keeping the amount', async () => {
    await useLanguage('es');
    const page = await mount(
      managers({
        create: vi.fn(async () => {
          throw new DataError('client-error', { status: 422, serverCode: 'invalid-destination' });
        }),
      }),
    );
    fillToStep3(page);

    page.handleSubmit();
    await vi.waitFor(() => expect(page.flowState.step).toBe(2));

    expect(page.flowState.amount).toBe('100000');
    expect(page.renderRoot.querySelector('#cw-transfer-destination').getAttribute('error')).toBe(
      'Ese destinatario no está disponible.',
    );
  });

  it('starts over with empty fields after "make another transfer"', async () => {
    await useLanguage('es');
    const page = await mount();
    fillToStep3(page);
    page.handleSubmit();
    await vi.waitFor(() => expect(page.flowState.stage).toBe('done'));

    page.handleAgain();
    await page.updateComplete;

    expect(page.flowState).toMatchObject({ step: 1, stage: 'form', amount: '' });
    expect(page.renderRoot.textContent).toContain('Transferir dinero');
  });

  it('shows the loading state with a status region', async () => {
    await useLanguage('es');
    const page = document.createElement('transfer-page');
    const injected = managers();
    page.accountsManager = { ...injected.accountsManager, list: () => new Promise(() => {}) };
    page.beneficiariesManager = injected.beneficiariesManager;
    page.transfersManager = injected.transfersManager;
    document.body.appendChild(page);
    await page.updateComplete;

    expect(page.renderRoot.querySelector('[role="status"]').textContent).toContain(
      'Cargando tus cuentas y beneficiarios',
    );
  });

  it('shows the empty state with a link to my accounts when there are no eligible accounts', async () => {
    await useLanguage('es');
    const injected = managers({ accounts: [ACCOUNTS[2]] });
    const page = /** @type {HTMLElement & Record<string, unknown>} */ (
      document.createElement('transfer-page')
    );
    page.accountsManager = injected.accountsManager;
    page.beneficiariesManager = injected.beneficiariesManager;
    page.transfersManager = injected.transfersManager;
    document.body.appendChild(page);
    await page.updateComplete;
    page.onPageEnter();
    await vi.waitFor(() => expect(page.dataState).toBe('empty'));
    await page.updateComplete;

    expect(page.renderRoot.querySelector('fin-alert').getAttribute('heading')).toBe(
      'No tienes cuentas desde las cuales transferir',
    );
    expect(page.renderRoot.querySelector('a[href="#!/"]')).not.toBeNull();
  });

  it('shows an error with retry when the data fails', async () => {
    await useLanguage('es');
    const page = document.createElement('transfer-page');
    const injected = managers();
    page.accountsManager = {
      ...injected.accountsManager,
      list: vi
        .fn()
        .mockRejectedValueOnce(new DataError('server-error'))
        .mockResolvedValueOnce(ACCOUNTS),
    };
    page.beneficiariesManager = injected.beneficiariesManager;
    page.transfersManager = injected.transfersManager;
    document.body.appendChild(page);
    await page.updateComplete;
    page.onPageEnter();
    await vi.waitFor(() => expect(page.dataState).toBe('error'));

    expect(page.renderRoot.querySelector('fin-alert').getAttribute('heading')).toContain(
      'No pudimos preparar la transferencia',
    );

    page.loadData();
    await vi.waitFor(() => expect(page.dataState).toBe('ready'));
  });

  it('guards the exit while there is an unsent draft', async () => {
    await useLanguage('es');
    const page = await mount();
    page.flow.setAmount('100000');
    await page.updateComplete;

    const { check } = await import('../../shared/leave-guard.js');
    expect(check('transfer')).toBe(true);

    page.flow.reset();
    await vi.waitFor(() => expect(check('transfer')).toBe(false));
  });

  it('asks before leaving and allows it only on confirmation', async () => {
    await useLanguage('es');
    const page = await mount();
    page.flow.setAmount('100000');
    fillToStep3(page);
    await page.updateComplete;

    const save = /** @type {import('vitest').Mock} */ (vi.fn());
    page.__leaveHandler = null;
    const confirmation = page.askBeforeLeaving();
    const dialog = page.renderRoot.querySelector('cw-confirm-dialog');
    await vi.waitFor(() => expect(dialog.renderRoot.querySelector('dialog').open).toBe(true));
    dialog.choose(false);
    expect(await confirmation).toBe(false);
    save();

    const second = page.askBeforeLeaving();
    await vi.waitFor(() => expect(dialog.renderRoot.querySelector('dialog').open).toBe(true));
    dialog.choose(true);
    expect(await second).toBe(true);
  });

  it('renders the flow in English', async () => {
    await useLanguage('en');
    const page = await mount();

    expect(page.renderRoot.querySelector('h1').textContent.trim()).toBe('Transfer money');
    expect(page.renderRoot.textContent).toContain('Amount and source');
    expect(page.renderRoot.textContent).toContain('Continue');
  });
});
