import { describe, expect, it } from 'vitest';
import { appConfig, getConfig } from './app-config.js';

describe('app config', () => {
  it('exposes the regional format and API base URL', () => {
    expect(getConfig()).toBe(appConfig);
    expect(getConfig().locale).toBe('es-CO');
    expect(getConfig().currency).toBe('COP');
    expect(getConfig().apiBaseUrl).toMatch(/\/api\/v1$/);
    expect(getConfig().mock.scenarios).toContain('server-error');
    expect(getConfig().mock.scenarios).toContain('fast-timers');
    expect(getConfig().demoMode).toBe(true);
  });
});
