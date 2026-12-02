import { Then, When } from '@badeball/cypress-cucumber-preprocessor';
import { visit } from '../visit.js';

function themeSelect() {
  return cy.get('cw-app-header').shadow().find('fin-select').eq(0);
}

function languageSelect() {
  return cy.get('cw-app-header').shadow().find('fin-select').eq(1);
}

When('visito una ruta inexistente', () => {
  visit('/#!/no-existe', { authenticated: true });
});

Then('veo el título de inicio', () => {
  cy.get('home-page', { timeout: 10000 }).shadow().find('h1').should('contain.text', 'Ana Pérez');
});

Then('la consola no tiene errores', () => {
  cy.get('@consoleError').should('not.have.been.called');
});

Then('veo la página no encontrada', () => {
  cy.get('not-found-page', { timeout: 10000 })
    .shadow()
    .find('h1')
    .should('contain.text', 'Página no encontrada');
});

Then('el enlace de regreso apunta al inicio', () => {
  cy.get('not-found-page').shadow().find('a').should('have.attr', 'href', '#!/');
});

When('cambio el idioma a inglés', () => {
  languageSelect().shadow().find('select').select('en', { force: true });
});

Then('el documento está en inglés', () => {
  cy.get('html').should('have.attr', 'lang', 'en');
});

Then('el título de inicio está en inglés', () => {
  cy.get('home-page').shadow().find('h1').should('contain.text', 'Hello, Ana Pérez');
});

When('cambio el tema a oscuro', () => {
  themeSelect().shadow().find('select').select('dark', { force: true });
});

Then('el documento usa el tema oscuro', () => {
  cy.get('html').should('have.attr', 'data-fin-theme', 'dark');
});

Then('el enlace de salto es el primer elemento enfocable', () => {
  cy.document().then((doc) => {
    const focusable = [
      ...doc.querySelectorAll('a[href], button, input, select, textarea, [tabindex]'),
    ].filter((element) => !element.disabled && element.tabIndex >= 0);

    expect(focusable[0]).to.have.class('cw-skip-link');
  });
});

When('activo el enlace de salto', () => {
  cy.get('.cw-skip-link').focus().click({ force: true });
});

Then('el foco está en el contenido principal', () => {
  cy.get('#app-content').should('have.focus');
});

When('navego programáticamente al inicio', () => {
  cy.get('not-found-page').should('have.attr', 'state', 'active');
  cy.window().then((win) => {
    win.$bridge.navigate('home');
  });
});

Then('la URL es el inicio', () => {
  cy.location('hash').should('eq', '#!/');
});
