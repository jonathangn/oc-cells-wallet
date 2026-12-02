import { Then, When } from '@badeball/cypress-cucumber-preprocessor';
import { visit } from '../visit.js';

function themeSelect() {
  return cy.get('cw-app-header').shadow().find('fin-select').eq(0);
}

When('activo el tema claro', () => {
  themeSelect().shadow().find('select').select('light', { force: true });
  cy.get('html').should('have.attr', 'data-fin-theme', 'light');
});

When('activo el tema oscuro', () => {
  themeSelect().shadow().find('select').select('dark', { force: true });
  cy.get('html').should('have.attr', 'data-fin-theme', 'dark');
});

Then('la página no tiene violaciones graves de accesibilidad', () => {
  cy.injectAxe();
  cy.checkA11y(null, {
    includedImpacts: ['serious', 'critical'],
  });
});

When('visito la ruta raíz con un viewport de 320 px', () => {
  cy.viewport(320, 800);
  visit('/');
});

Then('no hay desplazamiento horizontal', () => {
  cy.document().then((doc) => {
    expect(doc.documentElement.scrollWidth).to.be.at.most(320);
  });
});
