import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearMemory,
  clearSessionMemory,
  getItem,
  getSessionItem,
  removeItem,
  removeSessionItem,
  setItem,
  setSessionItem,
} from './storage.js';

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    clearMemory();
    clearSessionMemory();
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

  it('reads and writes session values', () => {
    setSessionItem('cw:session', 'value');
    expect(getSessionItem('cw:session')).toBe('value');
    expect(sessionStorage.getItem('cw:session')).toBe('value');
    removeSessionItem('cw:session');
    expect(getSessionItem('cw:session')).toBeNull();
  });

  it('keeps session values in memory when session storage throws', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    });

    expect(() => setSessionItem('cw:session', 'value')).not.toThrow();
    expect(getSessionItem('cw:session')).toBe('value');
    expect(() => removeSessionItem('cw:session')).not.toThrow();
    expect(getSessionItem('cw:session')).toBeNull();
  });
});
