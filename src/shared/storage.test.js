import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearMemory, getItem, removeItem, setItem } from './storage.js';

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
    clearMemory();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads and writes values', () => {
    setItem('cw:theme', 'dark');
    expect(getItem('cw:theme')).toBe('dark');
    removeItem('cw:theme');
    expect(getItem('cw:theme')).toBeNull();
  });

  it('keeps working when localStorage throws', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    vi.stubGlobal('localStorage', blocked);

    expect(() => setItem('cw:lang', 'en')).not.toThrow();
    expect(getItem('cw:lang')).toBe('en');
    expect(() => removeItem('cw:lang')).not.toThrow();
    expect(getItem('cw:lang')).toBeNull();
  });
});
