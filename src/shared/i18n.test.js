import { setWarnOnMissingKeys, t } from '@open-cells/localize';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getLanguage, initI18n, resetI18n, resolveInitialLang, setLanguage } from './i18n.js';
import { clearMemory } from './storage.js';

describe('i18n', () => {
  beforeEach(() => {
    localStorage.clear();
    clearMemory();
    resetI18n();
    delete document.documentElement.lang;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('uses the stored language when present', () => {
    expect(resolveInitialLang({ stored: 'en', navigatorLanguage: 'fr-FR' })).toBe('en');
  });

  it('falls back to Spanish for an unsupported browser language', () => {
    expect(resolveInitialLang({ stored: null, navigatorLanguage: 'fr-FR' })).toBe('es');
  });

  it('uses the base language of the browser when supported', () => {
    expect(resolveInitialLang({ stored: null, navigatorLanguage: 'en-US' })).toBe('en');
  });

  it('falls back to Spanish and reports an error when resources fail to load', async () => {
    const storage = { getItem: () => null, setItem: vi.fn() };
    const result = await initI18n({ request: async () => undefined, storage });

    expect(result).toEqual({ lang: 'es', error: true });
    expect(storage.setItem).toHaveBeenCalledWith('cw:lang', 'es');
    expect(document.documentElement.lang).toBe('es');
  });

  it('loads resources and applies the initial language', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ es: {}, en: {} }))),
    );

    const result = await initI18n({
      storage: { getItem: () => null, setItem: vi.fn() },
      navigatorLanguage: 'es-CO',
    });

    expect(result).toEqual({ lang: 'es', error: false });
    expect(document.documentElement.lang).toBe('es');
  });

  it('warns for missing keys only when the development warning is enabled', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ es: {}, en: {} }))),
    );
    await initI18n({
      storage: { getItem: () => null, setItem: vi.fn() },
      navigatorLanguage: 'es-CO',
    });

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    setWarnOnMissingKeys(true);
    expect(t('cw.missing.key')).toBeNull();
    expect(warn).toHaveBeenCalled();

    setWarnOnMissingKeys(false);
    warn.mockClear();
    expect(t('cw.missing.key')).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('changes the language, the document lang and storage', () => {
    expect(setLanguage('en')).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('cw:lang')).toBe('en');
    expect(getLanguage()).toBe('en');
  });
});
