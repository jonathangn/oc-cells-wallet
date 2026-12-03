import { beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_VERSION } from '../../config/version.js';
import { DataError } from '../../data/errors.js';
import en from '../../locales/en.json';
import es from '../../locales/es.json';
import { initI18n, resetI18n } from '../../shared/i18n.js';
import { resetSession, start } from '../../shared/session.js';
import { clearSessionMemory } from '../../shared/storage.js';
import './home-page.js';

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

const TRANSACTIONS = [
  {
    id: 'm-001',
    description: 'Salario',
    amount: '4500000',
    date: '2026-03-15T08:15:00.000Z',
    status: 'completed',
    category: 'salary',
    reference: 'REF-1',
  },
  {
    id: 'm-002',
    description: 'Supermercado',
    amount: '-85000',
    date: '2026-03-15T18:40:00.000Z',
    status: 'completed',
    category: 'groceries',
    reference: 'REF-2',
  },
];

/**
 * Loads both catalogs so English can be rendered in happy-dom.
 *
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
 * Builds a fake accounts manager.
 *
 * @param {{list?: () => Promise<Record<string, unknown>[]>}} [options]
 * @returns {{list: import('vitest').Mock, get: import('vitest').Mock, invalidate: import('vitest').Mock}}
 */
function accountsManager({ list = async () => ACCOUNTS } = {}) {
  return {
    list: vi.fn(list),
    get: vi.fn(async () => ACCOUNTS[0]),
    invalidate: vi.fn(),
  };
}

/**
 * Builds a fake transactions manager.
 *
 * @param {{listByAccount?: (id: string, options?: Record<string, unknown>) => Promise<Record<string, unknown>[]>}} [options]
 * @returns {{listByAccount: import('vitest').Mock, invalidate: import('vitest').Mock}}
 */
function transactionsManager({ listByAccount = async () => TRANSACTIONS } = {}) {
  return {
    listByAccount: vi.fn(listByAccount),
    invalidate: vi.fn(),
  };
}

/**
 * Mounts the dashboard with injected managers.
 *
 * @param {{accounts?: ReturnType<typeof accountsManager>, transactions?: ReturnType<typeof transactionsManager>}} [options]
 * @returns {Promise<HTMLElement & Record<string, unknown>>}
 */
async function mount({ accounts, transactions } = {}) {
  const page = /** @type {HTMLElement & Record<string, unknown>} */ (
    document.createElement('home-page')
  );
  page.accountsManager = accounts ?? accountsManager();
  page.transactionsManager = transactions ?? transactionsManager();
  document.body.appendChild(page);
  await page.updateComplete;
  page.onPageEnter();
  await page.updateComplete;
  await vi.waitFor(() => expect(page.accountsState).not.toBe('loading'));
  await page.updateComplete;
  return page;
}

/**
 * All text inside the page, including its shadow root.
 *
 * @param {HTMLElement} page
 * @returns {string}
 */
function textOf(page) {
  return page.renderRoot.textContent;
}

describe('home dashboard', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="cw-announcer" aria-live="polite"></div>';
    resetSession();
    sessionStorage.clear();
    clearSessionMemory();
    resetI18n();
    vi.unstubAllGlobals();
  });

  it('shows one h1, the greeting and both section headings', async () => {
    start({
      user: { id: 'p-001', name: 'Ana Pérez' },
      accessToken: 'mock-token',
      expiresInSeconds: 900,
    });
    await useLanguage('es');
    const page = await mount();

    const headings = page.renderRoot.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent.trim()).toBe('Mis cuentas');
    expect(textOf(page)).toContain('Hola, Ana Pérez');
    expect(textOf(page)).toContain('Cuentas');
    expect(textOf(page)).toContain('Movimientos recientes');
    expect(textOf(page)).toContain(APP_VERSION);
  });

  it('renders one card per account with masked numbers and hidden balances', async () => {
    await useLanguage('es');
    const page = await mount();

    const cards = page.renderRoot.querySelectorAll('fin-account-card');
    expect(cards).toHaveLength(3);

    for (const card of cards) {
      const visible = card.renderRoot?.textContent ?? '';
      expect(visible).not.toContain('2350000');
      expect(visible).not.toContain('9999000012341001');
      expect(visible).not.toContain('890000');
    }
    for (const account of ACCOUNTS) {
      expect(page.renderRoot.textContent).not.toContain(account.number);
      expect(page.renderRoot.textContent).not.toContain(account.balance);
    }
  });

  it('preselects the first account and loads its movements', async () => {
    await useLanguage('es');
    const transactions = transactionsManager();
    const page = await mount({ transactions });

    expect(page.selectedAccountId).toBe('a-001');
    expect(transactions.listByAccount).toHaveBeenCalledWith('a-001', expect.anything());
    expect(page.renderRoot.querySelector('fin-transaction-list').transactions).toEqual(
      TRANSACTIONS,
    );
  });

  it('marks only one card as selected', async () => {
    await useLanguage('es');
    const page = await mount();

    const selected = [...page.renderRoot.querySelectorAll('fin-account-card')].filter(
      (card) => card.selected,
    );
    expect(selected).toHaveLength(1);
    expect(selected[0].getAttribute('data-account-id')).toBe('a-001');
  });

  it('moves the selection to another card, announces it and reloads', async () => {
    await useLanguage('es');
    const transactions = transactionsManager();
    const page = await mount({ transactions });

    page.renderRoot.querySelectorAll('fin-account-card')[1].dispatchEvent(
      new CustomEvent('fin-selected-change', {
        detail: { selected: true },
        bubbles: true,
        composed: true,
      }),
    );
    await page.updateComplete;

    expect(page.selectedAccountId).toBe('a-002');
    expect(transactions.listByAccount).toHaveBeenLastCalledWith('a-002', expect.anything());
    expect(document.getElementById('cw-announcer').textContent).toContain(
      'Mostrando movimientos de Cuenta corriente',
    );
  });

  it('ignores an attempt to deselect the selected card', async () => {
    await useLanguage('es');
    const page = await mount();
    const card = page.renderRoot.querySelectorAll('fin-account-card')[0];

    card.dispatchEvent(
      new CustomEvent('fin-selected-change', {
        detail: { selected: false },
        bubbles: true,
        composed: true,
      }),
    );
    await page.updateComplete;

    expect(page.selectedAccountId).toBe('a-001');
    expect(card.selected).toBe(true);
  });

  it('keeps the selected card selected when it is activated again', async () => {
    await useLanguage('es');
    const page = await mount();
    const account = ACCOUNTS[0];

    page.handleSelectedChange({
      target: { getAttribute: () => account.id, selected: false },
      detail: { selected: true },
    });

    expect(page.selectedAccountId).toBe('a-001');
  });

  it('shows the loading state with skeletons and a status region', async () => {
    await useLanguage('es');
    const page = document.createElement('home-page');
    page.accountsManager = accountsManager({ list: () => new Promise(() => {}) });
    page.transactionsManager = transactionsManager();
    document.body.appendChild(page);
    await page.updateComplete;

    const skeletons = page.renderRoot.querySelectorAll('fin-account-card[loading]');
    expect(skeletons).toHaveLength(3);
    expect(page.renderRoot.querySelector('[role="status"]').textContent).toContain(
      'Cargando tus cuentas',
    );
    expect(textOf(page)).not.toContain('2350000');
  });

  it('shows the empty state and no movements section', async () => {
    await useLanguage('es');
    const page = await mount({ accounts: accountsManager({ list: async () => [] }) });

    expect(page.accountsState).toBe('empty');
    expect(textOf(page)).toContain('Aún no tienes cuentas');
    expect(page.renderRoot.querySelector('fin-transaction-list')).toBeNull();
  });

  it('shows an error with retry when the accounts fail', async () => {
    await useLanguage('es');
    const accounts = accountsManager({
      list: vi
        .fn()
        .mockRejectedValueOnce(new DataError('server-error'))
        .mockResolvedValueOnce(ACCOUNTS),
    });
    const page = await mount({ accounts });
    await vi.waitFor(() => expect(page.accountsState).toBe('error'));
    await page.updateComplete;

    const alert = page.renderRoot.querySelector('fin-alert');
    expect(alert.getAttribute('heading')).toBe('No pudimos cargar tus cuentas');
    expect(alert.getAttribute('variant')).toBe('error');

    page.renderRoot.querySelector('fin-alert fin-button').click();
    await vi.waitFor(() => expect(page.accountsState).toBe('ready'));
    expect(page.renderRoot.querySelectorAll('fin-account-card')).toHaveLength(3);
  });

  it('keeps the cards and offers a retry when only the movements fail', async () => {
    await useLanguage('es');
    const transactions = transactionsManager({
      listByAccount: vi
        .fn()
        .mockRejectedValueOnce(new DataError('server-error'))
        .mockResolvedValueOnce(TRANSACTIONS),
    });
    const page = await mount({ transactions });

    await vi.waitFor(() => expect(page.transactionsState).toBe('error'));
    await page.updateComplete;

    expect(page.renderRoot.querySelectorAll('fin-account-card')).toHaveLength(3);
    const list = page.renderRoot.querySelector('fin-transaction-list');
    expect(list.error).toContain('No pudimos cargar los movimientos');

    page.retryTransactions();
    await vi.waitFor(() => expect(page.transactionsState).toBe('ready'));
    expect(list.transactions).toEqual(TRANSACTIONS);
  });

  it('discards a late response when the selection changes quickly', async () => {
    await useLanguage('es');
    const pending = [];
    const transactions = transactionsManager({
      listByAccount: vi.fn((id) => {
        return new Promise((resolve) => {
          pending.push({ id, resolve });
        });
      }),
    });
    const page = document.createElement('home-page');
    page.accountsManager = accountsManager();
    page.transactionsManager = transactions;
    document.body.appendChild(page);
    await page.updateComplete;
    page.onPageEnter();
    await vi.waitFor(() => expect(pending.length).toBe(1));

    page.selectAccount('a-002');
    await vi.waitFor(() => expect(pending.length).toBe(2));

    pending[1].resolve([{ ...TRANSACTIONS[1], id: 'from-b' }]);
    await vi.waitFor(() => expect(page.transactionsState).toBe('ready'));
    pending[0].resolve([{ ...TRANSACTIONS[0], id: 'from-a' }]);
    await page.updateComplete;

    expect(page.transactions).toEqual([{ ...TRANSACTIONS[1], id: 'from-b' }]);
  });

  it('cancels the requests when the page is left', async () => {
    await useLanguage('es');
    const page = await mount();
    const controller = page.__transactionsController;

    page.onPageLeave();

    expect(controller.signal.aborted).toBe(true);
  });

  it('opens the detail dialog for the selected movement', async () => {
    await useLanguage('es');
    const page = await mount();
    const dialog = page.renderRoot.querySelector('cw-transaction-detail');
    const open = vi.spyOn(dialog, 'open').mockImplementation(() => {});

    page.handleTransactionSelect({ detail: { transaction: TRANSACTIONS[0] } });

    expect(open).toHaveBeenCalledWith(TRANSACTIONS[0], expect.anything());
  });

  it('links to the movements of the selected account and to the transfer', async () => {
    await useLanguage('es');
    const page = await mount();

    expect(page.renderRoot.querySelector('a.view-all').getAttribute('href')).toBe(
      '#!/accounts/a-001',
    );
    expect(page.renderRoot.querySelector('a.transfer-link').getAttribute('href')).toBe(
      '#!/transfer',
    );
  });

  it('restores a remembered account that still exists', async () => {
    await useLanguage('es');
    const page = document.createElement('home-page');
    page.accountsManager = accountsManager();
    page.transactionsManager = transactionsManager();
    document.body.appendChild(page);
    await page.updateComplete;

    page.handleRememberedAccount({ accountId: 'a-002' });
    page.onPageEnter();
    await vi.waitFor(() => expect(page.accountsState).toBe('ready'));

    expect(page.selectedAccountId).toBe('a-002');
  });

  it('falls back to the first account when the remembered one is gone', async () => {
    await useLanguage('es');
    const page = document.createElement('home-page');
    page.accountsManager = accountsManager();
    page.transactionsManager = transactionsManager();
    document.body.appendChild(page);
    await page.updateComplete;

    page.handleRememberedAccount({ accountId: 'a-999' });
    page.onPageEnter();
    await vi.waitFor(() => expect(page.accountsState).toBe('ready'));

    expect(page.selectedAccountId).toBe('a-001');
  });

  it('renders the dashboard in English', async () => {
    start({
      user: { id: 'p-001', name: 'Ana Pérez' },
      accessToken: 'mock-token',
      expiresInSeconds: 900,
    });
    await useLanguage('en');
    const page = await mount();

    expect(textOf(page)).toContain('My accounts');
    expect(textOf(page)).toContain('Hello, Ana Pérez');
    expect(textOf(page)).toContain('Accounts');
    expect(textOf(page)).toContain('Recent transactions');
    expect(textOf(page)).toContain('View all transactions');
  });

  it('shows the restoring title without a session', async () => {
    await useLanguage('es');
    const page = await mount();

    expect(textOf(page)).toContain('Restaurando tu sesión');
  });
});
