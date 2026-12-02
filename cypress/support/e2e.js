import 'cypress-axe';

beforeEach(() => {
  cy.on('window:before:load', (win) => {
    cy.stub(win.console, 'error').as('consoleError');
  });
});
