import { Given, Then, When } from '@badeball/cypress-cucumber-preprocessor';
import { visit } from '../visit.js';

function homePage() {
  return cy.get('home-page', { timeout: 10000 });
}

function cards() {
  return homePage().shadow().find('fin-account-card');
}

function card(index) {
  return cards().eq(index);
}

function transactionList() {
  return homePage().shadow().find('fin-transaction-list');
}

/**
 * Reads the number of cards once they have rendered.
 *
 * @returns {Cypress.Chainable<number>}
 */
function countCards() {
  return cards().then(($found) => $found.length);
}

Given('que visito el dashboard con el escenario {string}', (scenario) => {
  visit(`/?mock=${scenario}`, { authenticated: true });
});

Given('que visito el dashboard', () => {
  visit('/', { authenticated: true });
});

When('abro el dashboard', () => {
  visit('/', { authenticated: true });
});

When('espero a que se carguen mis cuentas', () => {
  cards().should('have.length', 3);
  homePage().shadow().find('fin-transaction-list').should('exist');
});

Then('veo las tarjetas de mis cuentas con el número enmascarado', () => {
  cards().should('have.length', 3);
  cards()
    .first()
    .shadow()
    .find('[part="number"]')
    .invoke('text')
    .should('match', /••••\s*1001$/);
});

Then('ningún saldo ni número de cuenta completo está en la página', () => {
  homePage().then(($page) => {
    const text = $page[0].shadowRoot.textContent;
    for (const hidden of ['2350000', '890000', '9999000012341001', '9999000098762002']) {
      expect(text, `leaked ${hidden}`).to.not.include(hidden);
    }
  });
});

When('revelo el saldo de la primera tarjeta', () => {
  card(0).shadow().find('[part="toggle"]').click({ force: true });
});

Then('solo la primera tarjeta muestra su saldo', () => {
  card(0)
    .shadow()
    .find('[part="balance"]')
    .invoke('text')
    .should('match', /2\.350\.000/);
  card(1)
    .shadow()
    .find('[part="balance"]')
    .invoke('text')
    .should('not.match', /890\.000/);
});

Then('la primera cuenta está seleccionada y veo sus movimientos', () => {
  card(0).should('have.attr', 'selected');
  card(1).should('not.have.attr', 'selected');
  transactionList().shadow().find('li.item').should('have.length.at.least', 1);
});

When('selecciono la segunda cuenta', () => {
  card(1).shadow().find('[part="select"]').click({ force: true });
});

Then('solo la segunda tarjeta queda seleccionada', () => {
  card(0).should('not.have.attr', 'selected');
  card(1).should('have.attr', 'selected');
});

Then('se anuncia la cuenta cuyos movimientos se muestran', () => {
  cy.get('#cw-announcer').should('contain', 'Mostrando movimientos de Cuenta corriente');
});

When('activo la tarjeta ya seleccionada', () => {
  card(1).shadow().find('[part="select"]').click({ force: true });
});

Then('sigue seleccionada', () => {
  card(1).should('have.attr', 'selected');
  card(0).should('not.have.attr', 'selected');
});

Then('veo un enlace real a todos los movimientos de la cuenta', () => {
  homePage()
    .shadow()
    .find('a[href^="#!/accounts/"]')
    .should('have.attr', 'href')
    .and('match', /^#!\/accounts\/a-00\d$/);
});

When('abro el detalle de la primera cuenta desde el enlace', () => {
  homePage()
    .shadow()
    .find('a[href^="#!/accounts/"]')
    .then(($link) => {
      $link[0].click();
    });
  cy.get('account-detail-page', { timeout: 10000 }).should('exist');
});

Then('veo el detalle de esa cuenta con sus movimientos', () => {
  cy.get('account-detail-page', { timeout: 10000 })
    .shadow()
    .find('h1')
    .should('contain', 'Cuenta de ahorros');
  cy.get('account-detail-page')
    .shadow()
    .find('fin-transaction-list')
    .shadow()
    .find('li.item')
    .should('have.length.at.least', 1);
});

Then('veo el mensaje de que aún no tengo cuentas y ninguna lista', () => {
  homePage().shadow().find('p').contains('Aún no tienes cuentas').should('exist');
  transactionList().should('not.exist');
});

Then('veo el error al cargar mis cuentas con un botón de reintento', () => {
  homePage()
    .shadow()
    .find('fin-alert')
    .should('have.attr', 'heading', 'No pudimos cargar tus cuentas');
  homePage().shadow().find('fin-alert fin-button').should('exist');
});

Then('veo tarjetas de esqueleto y el anuncio de carga', () => {
  cards().should('have.length', 3);
  cards().each(($card) => {
    cy.wrap($card).should('have.attr', 'loading');
  });
  homePage().shadow().find('[role="status"]').should('contain', 'Cargando tus cuentas');
});

When('abro un movimiento de la lista', () => {
  transactionList().shadow().find('button.row').first().click({ force: true });
});

Then('veo el diálogo con el detalle del movimiento', () => {
  homePage().shadow().find('cw-transaction-detail').shadow().find('dialog').should('be.visible');
});

When('cierro el detalle con el teclado', () => {
  homePage()
    .shadow()
    .find('cw-transaction-detail')
    .shadow()
    .find('dialog fin-button')
    .shadow()
    .find('button')
    .focus();
  cy.focused().type('{esc}');
});

Then('el foco vuelve a la fila del movimiento', () => {
  transactionList()
    .shadow()
    .find('button.row')
    .first()
    .then(($row) => {
      const listRoot = $row[0].getRootNode();
      expect(listRoot.activeElement).to.eq($row[0]);
    });
});

Given('que abro el detalle de una cuenta inexistente', () => {
  visit('/#!/accounts/no-existe', { authenticated: true });
});

Then('veo el mensaje de cuenta no encontrada con el enlace de regreso', () => {
  cy.get('account-detail-page', { timeout: 10000 })
    .shadow()
    .find('fin-alert')
    .should('have.attr', 'heading', 'No encontramos esta cuenta');
  cy.get('account-detail-page').shadow().find('a[href="#!/"]').should('exist');
});

Then('el documento menciona el nombre de la cuenta', () => {
  cy.title().should('contain', 'Cuenta de ahorros');
});

Then('no hay cuentas listadas', () => {
  countCards().should('eq', 0);
});

When('visito el dashboard con un viewport de 320 px', () => {
  cy.viewport(320, 800);
  visit('/', { authenticated: true });
});

Then('la página está traducida al inglés', () => {
  homePage().shadow().find('h1').should('have.text', 'My accounts');
  homePage().shadow().find('a.transfer-link').should('contain', 'Make a transfer');
});

Given('que abro el dashboard con el tema oscuro', () => {
  visit('/', { authenticated: true, theme: 'dark' });
});
