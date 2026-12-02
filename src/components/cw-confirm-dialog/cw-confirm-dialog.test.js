import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '../../locales/en.json';
import es from '../../locales/es.json';
import { initI18n, resetI18n } from '../../shared/i18n.js';
import './cw-confirm-dialog.js';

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
 * @returns {Promise<HTMLElement & {open: (options?: Record<string, string>) => void, choose: (confirmed: boolean) => void}>}
 */
async function mount() {
  const element =
    /** @type {HTMLElement & {open: (o?: Record<string, string>) => void, choose: (c: boolean) => void}} */ (
      document.createElement('cw-confirm-dialog')
    );
  document.body.appendChild(element);
  await element.updateComplete;
  return element;
}

describe('cw-confirm-dialog', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="cw-announcer"></div>';
    resetI18n();
    vi.unstubAllGlobals();
  });

  it('opens as a modal with the translated title and both actions', async () => {
    await useLanguage('es');
    const element = await mount();

    element.open();
    await element.updateComplete;

    const dialog = element.renderRoot.querySelector('dialog');
    expect(dialog.open).toBe(true);
    expect(element.renderRoot.textContent).toContain('¿Salir de la transferencia?');
    expect(element.renderRoot.textContent).toContain('Seguir aquí');
    expect(element.renderRoot.textContent).toContain('Salir');
    expect(dialog.getAttribute('aria-labelledby')).toBe('cw-confirm-dialog-title');
  });

  it('focuses the safe action first', async () => {
    await useLanguage('es');
    const element = await mount();

    element.open();
    await element.updateComplete;
    await Promise.resolve();

    const focused = element.renderRoot.activeElement;
    expect(focused?.closest('[data-action="stay"]')).not.toBeNull();
  });

  it('reports staying and closes', async () => {
    await useLanguage('es');
    const element = await mount();
    const onResult = vi.fn();
    element.addEventListener('cw-confirm-dialog-result', onResult);

    element.open();
    await element.updateComplete;
    element.renderRoot
      .querySelector('[data-action="stay"]')
      .dispatchEvent(new Event('click', { bubbles: true, composed: true }));

    expect(onResult).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { confirmed: false } }),
    );
    expect(element.renderRoot.querySelector('dialog').open).toBe(false);
  });

  it('reports leaving and closes', async () => {
    await useLanguage('es');
    const element = await mount();
    const onResult = vi.fn();
    element.addEventListener('cw-confirm-dialog-result', onResult);

    element.open();
    await element.updateComplete;
    element.renderRoot
      .querySelector('[data-action="leave"]')
      .dispatchEvent(new Event('click', { bubbles: true, composed: true }));

    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ detail: { confirmed: true } }));
    expect(element.renderRoot.querySelector('dialog').open).toBe(false);
  });

  it('treats Escape as staying', async () => {
    await useLanguage('es');
    const element = await mount();
    const onResult = vi.fn();
    element.addEventListener('cw-confirm-dialog-result', onResult);

    element.open();
    await element.updateComplete;
    element.renderRoot
      .querySelector('dialog')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(onResult).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { confirmed: false } }),
    );
    expect(element.renderRoot.querySelector('dialog').open).toBe(false);
  });

  it('renders both actions in English', async () => {
    await useLanguage('en');
    const element = await mount();

    element.open();
    await element.updateComplete;

    expect(element.renderRoot.textContent).toContain('Leave the transfer?');
    expect(element.renderRoot.textContent).toContain('Stay here');
    expect(element.renderRoot.textContent).toContain('Leave');
  });
});
