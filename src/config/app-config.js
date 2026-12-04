function joinBase(base, path) {
  const normalizedBase = base.endsWith('/') ? base.slice(0, -1) : base;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

const baseUrl = import.meta.env?.BASE_URL ?? '/';

export const appConfig = Object.freeze({
  defaultLanguage: 'es',
  supportedLanguages: ['es', 'en'],
  locale: 'es-CO',
  currency: 'COP',
  apiBaseUrl: joinBase(baseUrl, '/api/v1'),
  demoMode: import.meta.env?.VITE_DEMO_MODE !== 'false',
  mock: Object.freeze({
    defaultScenario: 'default',
    scenarios: [
      'default',
      'slow',
      'server-error',
      'empty',
      'fast-timers',
      'transfer-lost-response',
    ],
    latencyMs: 300,
  }),
});

/**
 * Returns the application configuration shared with Open Cells.
 *
 * @returns {typeof appConfig} The application configuration.
 */
export function getConfig() {
  return appConfig;
}
