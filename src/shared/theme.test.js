import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearMemory } from './storage.js';
import { applyTheme, getTheme, initTheme, setTheme } from './theme.js';

describe('theme', () => {
  beforeEach(() => {
    localStorage.clear();
    clearMemory();
    document.documentElement.removeAttribute('data-fin-theme');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defaults to the system theme', () => {
    expect(getTheme()).toBe('system');
  });

  it('applies light and dark themes', () => {
    const root = document.createElement('div');

    applyTheme('light', root);
    expect(root.getAttribute('data-fin-theme')).toBe('light');

    applyTheme('dark', root);
    expect(root.getAttribute('data-fin-theme')).toBe('dark');
  });

  it('removes the attribute for the system theme', () => {
    const root = document.createElement('div');
    root.setAttribute('data-fin-theme', 'dark');

    applyTheme('system', root);
    expect(root.hasAttribute('data-fin-theme')).toBe(false);
  });

  it('persists the selected theme and applies it on startup', () => {
    expect(setTheme('dark')).toBe('dark');
    expect(localStorage.getItem('cw:theme')).toBe('dark');

    document.documentElement.removeAttribute('data-fin-theme');
    expect(initTheme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-fin-theme')).toBe('dark');
  });

  it('applies the theme when storage is blocked', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });

    expect(() => setTheme('dark')).not.toThrow();
    expect(document.documentElement.getAttribute('data-fin-theme')).toBe('dark');
  });
});
