import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getLatency,
  getScenario,
  resetScenario,
  resolveScenario,
  setLatencyOverride,
  setScenario,
} from './scenarios.js';
import { clearMemory } from '../shared/storage.js';

describe('mock scenarios', () => {
  beforeEach(() => {
    clearMemory();
    resetScenario();
  });

  it('reads the scenario from the URL', () => {
    expect(resolveScenario({ search: '?mock=slow', stored: null })).toBe('slow');
  });

  it('reads the scenario from storage', () => {
    expect(resolveScenario({ search: '', stored: 'server-error' })).toBe('server-error');
  });

  it('falls back to default and warns for an unknown scenario', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(resolveScenario({ search: '?mock=otro', stored: null, warn: true })).toBe('default');
    expect(warn).toHaveBeenCalledOnce();

    warn.mockRestore();
  });

  it('uses 300 ms by default and a longer latency for the slow scenario', () => {
    expect(getLatency('default')).toBe(300);
    expect(getLatency('slow')).toBe(1500);
  });

  it('allows tests to disable latency', () => {
    setLatencyOverride(0);
    expect(getLatency('slow')).toBe(0);
  });

  it('caches the active scenario until reset', () => {
    setScenario('empty');
    expect(getScenario()).toBe('empty');
    resetScenario();
    expect(getScenario()).toBe('default');
  });
});
