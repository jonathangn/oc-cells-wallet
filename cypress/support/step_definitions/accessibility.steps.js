import { Then, When } from '@badeball/cypress-cucumber-preprocessor';
import { visit } from '../visit.js';

function themeSelect() {
  return cy.get('cw-app-header').shadow().find('fin-select').eq(0);
}

/**
 * Waits for the header button color transition, which otherwise makes axe read a
 * transient mid-transition contrast.
 *
 * @param {'light'|'dark'} theme
 * @returns {void}
 */
function waitForThemeColors(theme) {
  const expected = theme === 'light' ? 'rgb(15, 23, 42)' : 'rgb(248, 250, 252)';
  cy.get('cw-app-header').then(($header) => {
    const button = $header[0].shadowRoot
      ?.querySelector('fin-button')
      ?.shadowRoot?.querySelector('button');
    if (button) {
      // Headless Electron does not advance CSS transitions, so axe would read the
      // previous theme color. Removing the transition makes the computed color final.
      button.style.transition = 'none';
      cy.wrap(button).should('have.css', 'color', expected);
    }
  });
}

When('activo el tema claro', () => {
  themeSelect().shadow().find('select').select('light', { force: true });
  cy.get('html').should('have.attr', 'data-fin-theme', 'light');
  waitForThemeColors('light');
});

When('activo el tema oscuro', () => {
  themeSelect().shadow().find('select').select('dark', { force: true });
  cy.get('html').should('have.attr', 'data-fin-theme', 'dark');
  waitForThemeColors('dark');
});

Then('la página no tiene violaciones graves de accesibilidad', () => {
  cy.injectAxe();
  cy.checkA11y(null, {
    includedImpacts: ['serious', 'critical'],
  });
});

When('visito la ruta raíz con un viewport de 320 px', () => {
  cy.viewport(320, 800);
  visit('/', { authenticated: true });
});

Then('no hay desplazamiento horizontal', () => {
  cy.document().then((doc) => {
    expect(doc.documentElement.scrollWidth).to.be.at.most(320);
  });
});
