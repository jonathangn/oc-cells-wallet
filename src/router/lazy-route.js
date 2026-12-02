import { defineRouteError } from '../shared/route-error.js';

/**
 * Wraps a page import so a failed dynamic import renders a translated error page
 * with a retry instead of leaving the main region blank.
 *
 * @param {string} name
 * @param {() => Promise<unknown>} loader
 * @param {{define?: typeof defineRouteError, onError?: (error: unknown) => void}} [options]
 * @returns {() => Promise<void>}
 */
export function createRouteAction(name, loader, { define = defineRouteError, onError } = {}) {
  return async () => {
    try {
      await loader();
    } catch (error) {
      console.error(`[cells-wallet] Failed to load the "${name}" page.`, error);
      onError?.(error);
      define(`${name}-page`);
    }
  };
}
