import { request } from './http-client.js';

export const healthManager = {
  /**
   * Checks the simulated API and returns a normalized domain object.
   *
   * @returns {Promise<{status: string}>}
   */
  async check() {
    const payload = await request('health');
    return { status: payload.status };
  },
};
