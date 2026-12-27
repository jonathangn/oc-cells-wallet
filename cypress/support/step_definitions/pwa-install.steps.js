import { Then } from '@badeball/cypress-cucumber-preprocessor';

Then('el documento enlaza un manifest', () => {
  cy.get('link[rel="manifest"]')
    .should('have.attr', 'href')
    .then((href) => {
      expect(href).to.eq('/manifest.webmanifest');
      cy.wrap(href).as('manifestHref');
    });
});

Then('el manifest responde 200 con nombre, display e iconos', () => {
  cy.get('@manifestHref').then((href) => {
    cy.request(href).then((response) => {
      expect(response.status).to.eq(200);
      expect(response.body).to.include({
        name: 'Cells Wallet',
        short_name: 'Cells Wallet',
        lang: 'es',
        display: 'standalone',
      });
      expect(response.body.icons).to.be.an('array').and.have.length.greaterThan(0);
      cy.wrap(response.body.icons).as('manifestIcons');
      cy.wrap(new URL(href, Cypress.config('baseUrl')).toString()).as('manifestUrl');
    });
  });
});

Then('cada icono declarado responde 200', () => {
  cy.get('@manifestUrl').then((manifestUrl) => {
    cy.get('@manifestIcons').each((icon) => {
      const url = new URL(icon.src, manifestUrl).toString();
      cy.request(url).its('status').should('eq', 200);
    });
  });
});

Then('la aplicación no tiene errores de instalabilidad', () => {
  cy.wrap(
    Cypress.automation('remote:debugger:protocol', { command: 'Page.getInstallabilityErrors' }),
  )
    .its('installabilityErrors')
    .should('deep.equal', []);
});
