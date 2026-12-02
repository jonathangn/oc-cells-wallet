import 'fin-elements/tokens.css';
import 'fin-elements/open-cells';
import { startApp } from '@open-cells/core';
import './components/cw-app-header/cw-app-header.js';
import { appConfig } from './config/app-config.js';
import { routes } from './router/routes.js';
import { announce } from './shared/a11y.js';
import { initI18n, msg } from './shared/i18n.js';
import { publishPreferences } from './shared/preferences.js';
import { initTheme } from './shared/theme.js';
import './styles/main.scss';

function updateStaticTexts() {
  const skipLink = document.querySelector('.cw-skip-link');
  if (skipLink) {
    skipLink.textContent = msg('cw.app.skipToContent');
  }
  const loading = document.getElementById('app-loading');
  if (loading) {
    loading.textContent = msg('cw.app.loading');
  }
}

/**
 * Focuses the main region without changing the hash. Letting the browser follow
 * `#app-content` would look like an unknown route to the hash router.
 *
 * @returns {void}
 */
function setupSkipLink() {
  const link = document.querySelector('.cw-skip-link');
  const target = document.getElementById('app-content');
  if (!link || !target) {
    return;
  }
  link.addEventListener('click', (event) => {
    event.preventDefault();
    target.focus();
  });
}

async function bootstrap() {
  setupSkipLink();
  initTheme();
  updateStaticTexts();

  const [{ startMockApi }, { applyFormatDefaults }] = await Promise.all([
    import('./mocks/browser.js'),
    import('./config/format-defaults.js'),
  ]);
  applyFormatDefaults();

  const { error } = await initI18n();
  updateStaticTexts();
  if (error) {
    announce(msg('cw.app.loadError'));
  }

  try {
    await startMockApi();
  } catch (mockError) {
    console.warn('[cells-wallet] The simulated API could not start.', mockError);
  }

  document.getElementById('app-loading')?.remove();
  startApp({ mainNode: 'app-content', routes, appConfig });
  publishPreferences();
}

bootstrap().catch((error) => {
  console.error('[cells-wallet] The application failed to start.', error);
  announce(msg('cw.app.loadError'));
});
