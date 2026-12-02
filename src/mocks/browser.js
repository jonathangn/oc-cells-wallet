import { setupWorker } from 'msw/browser';
import { handlers } from './handlers/index.js';

export const worker = setupWorker(...handlers);

/**
 * Starts the simulated API in the browser before the app renders.
 *
 * @returns {Promise<typeof worker>}
 */
export async function startMockApi() {
  const base = import.meta.env?.BASE_URL ?? '/';
  const serviceWorkerUrl = `${base.endsWith('/') ? base : `${base}/`}mockServiceWorker.js`;

  await worker.start({
    serviceWorker: { url: serviceWorkerUrl },
    onUnhandledRequest: 'bypass',
    quiet: !import.meta.env?.DEV,
  });

  return worker;
}
