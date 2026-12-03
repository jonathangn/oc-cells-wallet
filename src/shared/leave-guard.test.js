import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  check,
  clearLeaveGuard,
  hasDirtyGuard,
  release,
  resetLeaveGuards,
  setLeaveGuard,
  size,
} from './leave-guard.js';

describe('leave guard', () => {
  beforeEach(() => {
    resetLeaveGuards();
  });

  afterEach(() => {
    resetLeaveGuards();
  });

  it('cancels leaving a page whose guard reports unsent data', () => {
    setLeaveGuard('transfer', () => true);

    expect(check('transfer')).toBe(true);
    expect(hasDirtyGuard()).toBe(true);
  });

  it('allows leaving when the guard reports no data', () => {
    setLeaveGuard('transfer', () => false);

    expect(check('transfer')).toBe(false);
    expect(hasDirtyGuard()).toBe(false);
  });

  it('allows leaving a page that never registered a guard', () => {
    expect(check('transfer')).toBe(false);
    expect(check(undefined)).toBe(false);
    expect(check(null)).toBe(false);
  });

  it('reads the current state on every check', () => {
    let dirty = true;
    setLeaveGuard('transfer', () => dirty);

    expect(check('transfer')).toBe(true);
    dirty = false;
    expect(check('transfer')).toBe(false);
  });

  it('releases a guard so the exit continues', () => {
    setLeaveGuard('transfer', () => true);
    release('transfer');

    expect(check('transfer')).toBe(false);
    expect(size()).toBe(0);
  });

  it('clears a guard by page name without touching the others', () => {
    setLeaveGuard('transfer', () => true);
    setLeaveGuard('other', () => true);
    clearLeaveGuard('transfer');

    expect(check('transfer')).toBe(false);
    expect(check('other')).toBe(true);
    expect(size()).toBe(1);
  });

  it('registers one beforeunload listener only while a guard exists', () => {
    const add = vi.spyOn(globalThis, 'addEventListener');
    const remove = vi.spyOn(globalThis, 'removeEventListener');

    setLeaveGuard('transfer', () => true);
    expect(add).toHaveBeenCalledWith('beforeunload', expect.any(Function));

    clearLeaveGuard('transfer');
    expect(remove).toHaveBeenCalledWith('beforeunload', expect.any(Function));

    add.mockRestore();
    remove.mockRestore();
  });

  it('prevents the unload only when some guard holds data', () => {
    setLeaveGuard('transfer', () => true);
    const event = new Event('beforeunload', { cancelable: true });
    globalThis.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);

    release('transfer');
    const clean = new Event('beforeunload', { cancelable: true });
    globalThis.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
  });
});
