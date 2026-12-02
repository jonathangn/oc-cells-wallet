import { delay, getLatency, getScenario } from '../scenarios.js';

/**
 * GET /api/v1/health handled by the simulated API.
 *
 * @param {{request: Request}} info
 * @returns {Promise<Response>}
 */
export async function healthResolver({ request }) {
  void request;
  const scenario = getScenario();
  await delay(getLatency(scenario));

  if (scenario === 'server-error') {
    return Response.json({ error: 'server-error' }, { status: 500 });
  }

  return Response.json({ status: 'ok' });
}
