// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { healthManager } from '../data/health-manager.js';
import { server } from './node.js';
import { resetScenario, setLatencyOverride, setScenario } from './scenarios.js';

describe('simulated API in Node', () => {
  beforeAll(() => {
    server.listen({ onUnhandledRequest: 'error' });
  });

  afterAll(() => {
    server.close();
  });

  beforeEach(() => {
    resetScenario();
    setLatencyOverride(0);
    setScenario('default');
  });

  it('returns the normalized health status', async () => {
    await expect(healthManager.check()).resolves.toEqual({ status: 'ok' });
  });

  it('raises a typed server error when the scenario fails', async () => {
    setScenario('server-error');

    await expect(healthManager.check()).rejects.toMatchObject({
      code: 'server-error',
      status: 500,
      messageKey: 'cw.errors.server-error',
    });
  });
});
