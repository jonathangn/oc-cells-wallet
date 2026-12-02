import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DataError } from '../../data/errors.js';
import en from '../../locales/en.json';
import es from '../../locales/es.json';
import { initI18n, resetI18n } from '../../shared/i18n.js';
import { resetSession, start } from '../../shared/session.js';
import { clearSessionMemory } from '../../shared/storage.js';
import './account-detail-page.js';

const ACCOUNT = {
  id: 'a-001',
  name: 'Cuenta de ahorros',
  type: 'savings',
  number: '9999000012341001',
  balance: '2350000',
  currency: 'COP',
};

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
 * Builds a fake accounts manager.
 *
 * @param {{get?: (id: string, options?: Record<string, unknown>) => Promise<Record<string, unknown>>}} [options]
 * @returns {Record<string, import('vitest').Mock>}
 */
function accountsManager({ get = async () => ACCOUNT } = {}) {
  return { get: vi.fn(get), list: vi.fn(async () => [ACCOUNT]), invalidate: vi.fn() };
}

/**
 * @param {{listByAccount?: (id: string, options?: Record<string, unknown>) => Promise<unknown[]>}} [options]
 * @returns {Record<string, import('vitest').Mock>}
 */
function transactionsManager({ listByAccount = async () => TRANSACTIONS } = {}) {
  return { listByAccount: vi.fn(listByAccount), invalidate: vi.fn() };
}

/**
 * Mounts the page with a route parameter.
 *
 * @param {string} accountId
 * @param {{accounts?: Record<string, import('vitest').Mock>, transactions?: Record<string, import('vitest').Mock>}} [options]
 * @returns {Promise<HTMLElement & Record<string, unknown>>}
 */
async function mount(accountId, { accounts, transactions } = {}) {
  const page = /** @type {HTMLElement & Record<string, unknown>} */ (
    document.createElement('account-detail-page')
  );
  page.accountsManager = accounts ?? accountsManager();
  page.transactionsManager = transactions ?? transactionsManager();
  page.params = { accountId };
  document.body.appendChild(page);
  await page.updateComplete;
  page.onPageEnter();
  await vi.waitFor(() => expect(page.accountState).not.toBe('loading'));
  await page.updateComplete;
  return page;
}

describe('account detail page', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="cw-announcer"></div>';
    resetSession();
    sessionStorage.clear();
    clearSessionMemory();
    resetI18n();
    vi.unstubAllGlobals();
  });

  it('reads the account id from the route parameters and shows the name as h1', async () => {
    start({
      user: { id: 'p-001', name: 'Ana Pérez' },
      accessToken: 'mock-token',
      expiresInSeconds: 900,
    });
    await useLanguage('es');
    const accounts = accountsManager();
    const page = await mount('a-001', { accounts });

    expect(accounts.get).toHaveBeenCalledWith('a-001', expect.anything());
    const headings = page.renderRoot.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent.trim()).toBe('Cuenta de ahorros');
  });

  it('shows a non-selectable card and the movement list with a back link', async () => {
    await useLanguage('es');
    const page = await mount('a-001');

    const card = page.renderRoot.querySelector('fin-account-card');
    expect(card.hasAttribute('selectable')).toBe(false);
    expect(card.getAttribute('balance')).toBe('2350000');
    expect(page.renderRoot.querySelector('fin-transaction-list').transactions).toEqual(
      TRANSACTIONS,
    );
    expect(page.renderRoot.querySelector('a.back').getAttribute('href')).toBe('#!/');
  });

  it('publishes the account in ch-selected-account', async () => {
    await useLanguage('es');
    const page = await mount('a-001');
    const publish = vi.spyOn(page.pageController, 'publish');

    page.load();
    await vi.waitFor(() => expect(page.accountState).toBe('ready'));

    expect(publish).toHaveBeenCalledWith('ch-selected-account', { accountId: 'a-001' });
  });

  it('updates document.title with the account name', async () => {
    await useLanguage('es');
    const page = await mount('a-001');
    page.isActivePage = true;
    page.syncTitle();

    expect(document.title).toContain('Cuenta de ahorros');
  });

  it('shows a dedicated not-found state without data', async () => {
    await useLanguage('es');
    const accounts = accountsManager({
      get: async () => {
        throw new DataError('client-error', { status: 404, serverCode: 'not-found' });
      },
    });
    const page = await mount('no-existe', { accounts });

    expect(page.accountState).toBe('not-found');
    expect(page.renderRoot.querySelector('fin-alert').getAttribute('heading')).toBe(
      'No encontramos esta cuenta',
    );
    expect(page.renderRoot.querySelector('fin-account-card')).toBeNull();
    expect(page.renderRoot.querySelector('a[href="#!/"]')).toBeTruthy();
  });

  it('shows a loading state with skeletons', async () => {
    await useLanguage('es');
    const page = document.createElement('account-detail-page');
    page.accountsManager = accountsManager({ get: () => new Promise(() => {}) });
    page.transactionsManager = transactionsManager();
    page.params = { accountId: 'a-001' };
    document.body.appendChild(page);
    await page.updateComplete;

    expect(page.renderRoot.querySelector('[role="status"]').textContent).toContain(
      'Cargando la cuenta',
    );
    expect(page.renderRoot.querySelector('fin-account-card[loading]')).not.toBeNull();
  });

  it('shows an error with retry when the account fails', async () => {
    await useLanguage('es');
    const accounts = accountsManager({
      get: vi
        .fn()
        .mockRejectedValueOnce(new DataError('server-error'))
        .mockResolvedValueOnce(ACCOUNT),
    });
    const page = await mount('a-001', { accounts });

    expect(page.accountState).toBe('error');
    page.retryAccount();
    await vi.waitFor(() => expect(page.accountState).toBe('ready'));
    expect(page.renderRoot.querySelector('h1').textContent).toContain('Cuenta de ahorros');
  });

  it('keeps the card and retries only the movements when they fail', async () => {
    await useLanguage('es');
    const transactions = transactionsManager({
      listByAccount: vi
        .fn()
        .mockRejectedValueOnce(new DataError('server-error'))
        .mockResolvedValueOnce(TRANSACTIONS),
    });
    const page = await mount('a-001', { transactions });
    await vi.waitFor(() => expect(page.transactionsState).toBe('error'));

    expect(page.renderRoot.querySelector('fin-account-card')).not.toBeNull();
    expect(page.renderRoot.querySelector('fin-transaction-list').error).toContain(
      'No pudimos cargar los movimientos',
    );

    page.retryTransactions();
    await vi.waitFor(() => expect(page.transactionsState).toBe('ready'));
  });

  it('reloads when accountId changes and discards the previous response', async () => {
    await useLanguage('es');
    const pending = [];
    const accounts = accountsManager({
      get: vi.fn(
        (id) =>
          new Promise((resolve) => {
            pending.push({ id, resolve });
          }),
      ),
    });
    const page = document.createElement('account-detail-page');
    page.accountsManager = accounts;
    page.transactionsManager = transactionsManager();
    page.params = { accountId: 'a-001' };
    document.body.appendChild(page);
    await page.updateComplete;
    page.onPageEnter();
    await vi.waitFor(() => expect(pending.length).toBe(1));

    page.params = { accountId: 'a-002' };
    await vi.waitFor(() => expect(pending.length).toBe(2));

    pending[1].resolve({ ...ACCOUNT, id: 'a-002', name: 'Cuenta corriente' });
    await vi.waitFor(() => expect(page.accountState).toBe('ready'));
    pending[0].resolve(ACCOUNT);
    await page.updateComplete;

    expect(page.account.name).toBe('Cuenta corriente');
  });

  it('cancels the requests when the page is left', async () => {
    await useLanguage('es');
    const page = await mount('a-001');
    const controller = page.__transactionsController;

    page.onPageLeave();

    expect(controller.signal.aborted).toBe(true);
  });

  it('opens the movement dialog from the list', async () => {
    await useLanguage('es');
    const page = await mount('a-001');
    const dialog = page.renderRoot.querySelector('cw-transaction-detail');
    const open = vi.spyOn(dialog, 'open').mockImplementation(() => {});

    page.handleTransactionSelect({ detail: { transaction: TRANSACTIONS[0] } });

    expect(open).toHaveBeenCalledWith(TRANSACTIONS[0], expect.anything());
  });

  it('offers the transfer entry point', async () => {
    await useLanguage('es');
    const page = await mount('a-001');

    expect(page.renderRoot.querySelector('a.transfer-link').getAttribute('href')).toBe(
      '#!/transfer',
    );
  });

  it('renders the back link and states in English', async () => {
    await useLanguage('en');
    const page = await mount('a-001');

    expect(page.renderRoot.querySelector('a.back').textContent.trim()).toBe('Back to my accounts');
  });
});
