import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearRegistered, registerClearable, resetRegistry } from './registry.js';

describe('registry', () => {
  beforeEach(() => {
    resetRegistry();
  });

  it('clears every registered manager and allows unregistering', () => {
    const first = vi.fn();
    const second = vi.fn();
    const unregister = registerClearable(first);
    registerClearable(second);

    unregister();
    clearRegistered();

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
  });

  it('keeps clearing when one manager fails', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const second = vi.fn();
    registerClearable(() => {
      throw new Error('broken cache');
    });
    registerClearable(second);

    clearRegistered();

    expect(second).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
