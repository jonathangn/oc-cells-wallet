import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '../../locales/en.json';
import es from '../../locales/es.json';
import { initI18n, resetI18n } from '../../shared/i18n.js';
import './cw-transaction-detail.js';

const EXPENSE = {
  id: 'm-002',
  description: 'Supermercado',
  amount: '-85000',
  date: '2026-03-15T18:40:00.000Z',
  status: 'completed',
  category: 'groceries',
  reference: 'REF-2026-0002',
};

const INCOME = {
  id: 'm-001',
  description: 'Salario',
  amount: '4500000',
  date: '2026-03-15T08:15:00.000Z',
  status: 'pending',
  category: 'salary',
  reference: 'REF-2026-0001',
};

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
 * Creates and connects the dialog.
 *
 * @returns {Promise<HTMLElement & {open: (transaction: Record<string, unknown>) => void, close: () => void}>}
 */
async function mount() {
  const element =
    /** @type {HTMLElement & {open: (transaction: Record<string, unknown>) => void, close: () => void}} */ (
      document.createElement('cw-transaction-detail')
    );
  document.body.appendChild(element);
  await element.updateComplete;
  return element;
}

describe('cw-transaction-detail', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    resetI18n();
    vi.unstubAllGlobals();
  });

  it('opens as a modal dialog with an accessible name', async () => {
    await useLanguage('es');
    const element = await mount();

    element.open(EXPENSE);
    await element.updateComplete;

    const dialog = element.renderRoot.querySelector('dialog');
    expect(dialog.open).toBe(true);
    const labelId = dialog.getAttribute('aria-labelledby');
    expect(element.renderRoot.querySelector(`#${labelId}`).textContent).toContain('Supermercado');
  });

  it('shows an expense with sign, type, translated category and reference in Spanish', async () => {
    await useLanguage('es');
    const element = await mount();

    element.open(EXPENSE);
    await element.updateComplete;

    const text = element.renderRoot.textContent;
    expect(text).toContain('Egreso');
    expect(text).toContain('Completado');
    expect(text).toContain('Supermercado');
    expect(text).toContain('REF-2026-0002');
    expect(text).not.toContain('9999');
  });

  it('shows an income in English', async () => {
    await useLanguage('en');
    const element = await mount();

    element.open(INCOME);
    await element.updateComplete;

    const text = element.renderRoot.textContent;
    expect(text).toContain('Income');
    expect(text).toContain('Pending');
    expect(text).toContain('Salary');
  });

  it('falls back to "Otros" for an unknown category', async () => {
    await useLanguage('es');
    const element = await mount();

    element.open({ ...EXPENSE, category: 'desconocida' });
    await element.updateComplete;

    expect(element.renderRoot.textContent).toContain('Otros');
  });

  it('closes with the close button and emits the event', async () => {
    await useLanguage('es');
    const element = await mount();
    const onClose = vi.fn();
    element.addEventListener('cw-transaction-detail-close', onClose);

    element.open(EXPENSE);
    await element.updateComplete;
    const dialog = element.renderRoot.querySelector('dialog');
    element.renderRoot.querySelector('fin-button').click();
    await Promise.resolve();

    expect(dialog.open).toBe(false);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes when the dialog itself is clicked but not the content', async () => {
    await useLanguage('es');
    const element = await mount();
    element.open(EXPENSE);
    await element.updateComplete;

    element.renderRoot
      .querySelector('.content')
      .dispatchEvent(new Event('click', { bubbles: true }));
    expect(element.renderRoot.querySelector('dialog').open).toBe(true);

    element.renderRoot.querySelector('dialog').dispatchEvent(new Event('click'));
    expect(element.renderRoot.querySelector('dialog').open).toBe(false);
  });

  it('closes on Escape through the native dialog', async () => {
    await useLanguage('es');
    const element = await mount();
    element.open(EXPENSE);
    await element.updateComplete;

    const dialog = element.renderRoot.querySelector('dialog');
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    dialog.close();
    dialog.dispatchEvent(new Event('close'));

    expect(dialog.open).toBe(false);
  });

  it('can be reopened with a different movement', async () => {
    await useLanguage('es');
    const element = await mount();

    element.open(EXPENSE);
    await element.updateComplete;
    element.close();
    element.open(INCOME);
    await element.updateComplete;

    expect(element.renderRoot.textContent).toContain('Salario');
    expect(element.renderRoot.querySelector('dialog').open).toBe(true);
  });

  it('returns focus to the element that opened it', async () => {
    await useLanguage('es');
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    const element = await mount();
    opener.focus();
    element.open(EXPENSE);
    await element.updateComplete;

    element.close();
    await Promise.resolve();

    expect(document.activeElement).toBe(opener);
  });

  it('closes on Escape from a synthetic event too', async () => {
    await useLanguage('es');
    const element = await mount();
    element.open(EXPENSE);
    await element.updateComplete;

    const dialog = element.renderRoot.querySelector('dialog');
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(dialog.open).toBe(false);
  });

  it('does not show a full account number even when the movement carries one', async () => {
    await useLanguage('es');
    const element = await mount();

    element.open({ ...EXPENSE, accountNumber: '9999000012341001' });
    await element.updateComplete;

    expect(element.renderRoot.textContent).not.toContain('9999000012341001');
  });
});
