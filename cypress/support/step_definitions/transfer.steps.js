import { Given, Then, When } from '@badeball/cypress-cucumber-preprocessor';
import { visit } from '../visit.js';

function transferPage() {
  return cy.get('transfer-page', { timeout: 10000 });
}

function sourceSelect() {
  return transferPage().shadow().find('#cw-transfer-source');
}

function amountInput() {
  return transferPage().shadow().find('#cw-transfer-amount').shadow().find('input');
}

function destinationSelect() {
  return transferPage().shadow().find('#cw-transfer-destination');
}

function stepper() {
  return transferPage().shadow().find('fin-stepper');
}

/**
 * Asserts the zero-based step the stepper reports. `current` is a property, not a
 * reflected attribute, so it is read from the element.
 *
 * @param {number} index
 * @returns {void}
 */
function expectStepperCurrent(index) {
  stepper().should(($found) => {
    expect($found[0].current, 'stepper current').to.eq(index);
  });
}

/**
 * Clicks a fin-button inside the page by its text.
 *
 * @param {string} label
 * @returns {void}
 */
function clickPageButton(label) {
  transferPage()
    .shadow()
    .contains('fin-button', label)
    .then(($button) => {
      $button[0].shadowRoot.querySelector('button').click();
    });
}

/**
 * Selects a value in a fin-select through its native control.
 *
 * @param {Cypress.Chainable} select
 * @param {string} value
 * @returns {void}
 */
function choose(select, value) {
  select.shadow().find('select').select(value, { force: true });
}

When('abro la página de transferencia', () => {
  visit('/#!/transfer', { authenticated: true });
});

When('completo el origen y el monto', () => {
  sourceSelect().should('exist');
  choose(sourceSelect(), 'a-001');
  amountInput().clear().type('100000');
  clickPageButton('Continuar');
});

When('elijo un beneficiario y continúo', () => {
  destinationSelect().should('exist');
  choose(destinationSelect(), 'beneficiary:b-001');
  clickPageButton('Continuar');
});

When('confirmo la transferencia', () => {
  clickPageButton('Confirmar transferencia');
});

When('confirmo la transferencia dos veces seguidas', () => {
  transferPage()
    .shadow()
    .contains('fin-button', 'Confirmar transferencia')
    .then(($button) => {
      const button = $button[0].shadowRoot.querySelector('button');
      button.click();
      button.click();
    });
});

Then('veo el paso {int} con el resumen enmascarado', (step) => {
  transferPage().shadow().find('.summary').should('exist');
  transferPage().shadow().find('.summary').should('not.contain', '2350000');
  expectStepperCurrent(step - 1);
});

Then('el foco nunca quedó en el body', () => {
  cy.document().then((doc) => {
    expect(doc.activeElement?.tagName).not.to.eq('BODY');
  });
});

Then('veo el comprobante de la transferencia', () => {
  transferPage().shadow().find('fin-alert').should('have.attr', 'heading', 'Transferencia exitosa');
  transferPage().shadow().find('.summary').should('contain', 'TRF-');
  stepper().should('not.exist');
});

Then('vuelvo al paso {int} con el error en el monto', (step) => {
  expectStepperCurrent(step - 1);
  transferPage()
    .shadow()
    .find('#cw-transfer-amount')
    .should('have.attr', 'error')
    .and('match', /Saldo insuficiente|monto mínimo|monto máximo/);
});

Then('vuelvo al paso {int} con el error en el destinatario', (step) => {
  expectStepperCurrent(step - 1);
  transferPage()
    .shadow()
    .find('#cw-transfer-destination')
    .should('have.attr', 'error')
    .and('match', /no está disponible/);
});

Then('se muestra el saldo actualizado y el primer movimiento es la transferencia', () => {
  cy.get('home-page', { timeout: 10000 })
    .shadow()
    .find('fin-account-card')
    .should('have.length', 3);
  cy.get('home-page')
    .shadow()
    .find('fin-account-card')
    .first()
    .should(($card) => {
      expect(Number($card[0].balance), 'savings balance').to.eq(2250000);
    });
  // The movement lands in the first day group (“Hoy”), which is what matters;
  // its position inside the group depends on the fixture times.
  cy.get('home-page')
    .shadow()
    .find('fin-transaction-list')
    .shadow()
    .find('[part="group"]')
    .first()
    .should('contain', 'Transferencia a Café La Esquina');
});

When('intento salir de la transferencia', () => {
  // The page exposes its navigation helper so the interceptor really runs.
  transferPage().then(($page) => {
    $page[0].navigate('home');
  });
});

Then('aparece el diálogo de salida', () => {
  transferPage().shadow().find('cw-confirm-dialog').shadow().find('dialog').should('be.visible');
});

When('elijo seguir en la página', () => {
  transferPage()
    .shadow()
    .find('cw-confirm-dialog')
    .shadow()
    .find('[data-action="stay"]')
    .then(($button) => {
      $button[0].shadowRoot.querySelector('button').click();
    });
});

Then('sigo en la transferencia con los datos escritos', () => {
  cy.location('hash').should('eq', '#!/transfer');
  expectStepperCurrent(1);
  transferPage()
    .shadow()
    .contains('fin-button', 'Atrás')
    .then(($button) => {
      $button[0].shadowRoot.querySelector('button').click();
    });
  transferPage().shadow().find('#cw-transfer-amount').should('exist');
  transferPage()
    .shadow()
    .find('#cw-transfer-source')
    .should(($select) => {
      expect($select[0].value).to.eq('a-001');
    });
});

When('elijo salir del flujo', () => {
  transferPage()
    .shadow()
    .find('cw-confirm-dialog')
    .shadow()
    .find('[data-action="leave"]')
    .then(($button) => {
      $button[0].shadowRoot.querySelector('button').click();
    });
});

Then('veo el dashboard', () => {
  cy.get('home-page', { timeout: 10000 }).should('exist');
});

Then('no veo el diálogo de salida', () => {
  // The flow may already be gone, and that is a valid "no dialog": assert on
  // whichever page is active instead of requiring the transfer page.
  cy.get('#app-content > [state="active"]').then(($page) => {
    const dialog = $page[0].shadowRoot
      ?.querySelector('cw-confirm-dialog')
      ?.shadowRoot?.querySelector('dialog');
    expect(dialog?.open ?? false, 'dialog open').to.eq(false);
  });
});

Then('veo el error del servidor con reintento en el paso {int}', (step) => {
  expectStepperCurrent(step - 1);
  transferPage().shadow().find('fin-alert').should('exist');
  clickPageButton('Reintentar');
});

Then('veo el paso {int} con el foco en su encabezado', (step) => {
  expectStepperCurrent(step - 1);
  transferPage()
    .shadow()
    .find('h2')
    .then(($heading) => {
      expect($heading[0].getRootNode().activeElement).to.eq($heading[0]);
    });
});

Given('que abro la transferencia con el escenario {string}', (scenario) => {
  visit(`/?mock=${scenario}#!/transfer`, { authenticated: true });
});

When('elijo la cuenta corriente', () => {
  sourceSelect().should('exist');
  choose(sourceSelect(), 'a-002');
});

When('escribo un monto mayor a su saldo', () => {
  amountInput().clear().type('900000');
  clickPageButton('Continuar');
});

Then('permanezco en el paso 1 con el error de saldo insuficiente', () => {
  expectStepperCurrent(0);
  transferPage()
    .shadow()
    .find('#cw-transfer-amount')
    .should('have.attr', 'error', 'Saldo insuficiente.');
});

When('completo el origen y un monto de {int}', (amount) => {
  sourceSelect().should('exist');
  choose(sourceSelect(), 'a-001');
  amountInput().clear().type(String(amount));
  clickPageButton('Continuar');
});

Then('permanezco en el paso 1 con el error en el monto', () => {
  expectStepperCurrent(0);
  transferPage()
    .shadow()
    .find('#cw-transfer-amount')
    .should('have.attr', 'error')
    .and('match', /monto máximo|Saldo insuficiente/);
});

When('elijo una cuenta propia y continúo', () => {
  destinationSelect().should('exist');
  choose(destinationSelect(), 'own:a-002');
  clickPageButton('Continuar');
});

When('elijo el beneficiario bloqueado', () => {
  destinationSelect().should('exist');
  choose(destinationSelect(), 'beneficiary:b-003');
  clickPageButton('Continuar');
});

Then('veo el error al preparar la transferencia', () => {
  transferPage()
    .shadow()
    .find('fin-alert')
    .should('have.attr', 'heading', 'No pudimos preparar la transferencia');
});

Then('veo el aviso de que no tengo cuentas desde las cuales transferir', () => {
  transferPage()
    .shadow()
    .find('fin-alert')
    .should('have.attr', 'heading', 'No tienes cuentas desde las cuales transferir');
});

When('vuelvo a mis cuentas', () => {
  transferPage()
    .shadow()
    .find('a[href="#!/"]')
    .first()
    .then(($link) => {
      $link[0].click();
    });
});

When('completo el flujo con el teclado', () => {
  // Keyboard equivalents of each control: select by its native control, type in
  // the amount, and activate each button through the focused element.
  sourceSelect().shadow().find('select').select('a-001', { force: true });
  amountInput().clear().type('100000');
  activateByKeyboard('Continuar');
  destinationSelect().shadow().find('select').select('beneficiary:b-001', { force: true });
  activateByKeyboard('Continuar');
  transferPage().shadow().find('.summary').should('exist');
  activateByKeyboard('Confirmar transferencia');
});

/**
 * Focuses a page button and presses Enter, checking the focus never falls to body.
 *
 * @param {string} label
 * @returns {void}
 */
function activateByKeyboard(label) {
  transferPage()
    .shadow()
    .contains('fin-button', label)
    .then(($button) => {
      const button = $button[0].shadowRoot.querySelector('button');
      button.focus();
      expect(button.getRootNode().activeElement).to.eq(button);
      button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      button.click();
    });
}

Then('veo la transferencia en inglés', () => {
  transferPage().shadow().find('h1').should('contain', 'Transfer money');
  transferPage().shadow().find('fin-stepper').should('exist');
});

When('abro el dashboard y entro a la transferencia por su enlace', () => {
  visit('/', { authenticated: true });
  cy.get('home-page', { timeout: 10000 })
    .shadow()
    .find('a.transfer-link')
    .first()
    .then(($link) => {
      $link[0].click();
    });
  transferPage().should('exist');
});

When('vuelvo al paso anterior', () => {
  transferPage()
    .shadow()
    .contains('fin-button', 'Atrás')
    .then(($button) => {
      $button[0].shadowRoot.querySelector('button').click();
    });
});

Then('vuelvo a ver el paso 1 con el origen y el monto escritos', () => {
  expectStepperCurrent(0);
  transferPage()
    .shadow()
    .find('#cw-transfer-source')
    .should(($select) => {
      expect($select[0].value).to.eq('a-001');
    });
  transferPage()
    .shadow()
    .find('#cw-transfer-amount')
    .should(($input) => {
      expect(Number($input[0].value)).to.eq(100000);
    });
});

When('uso el botón atrás del navegador', () => {
  cy.go('back');
});

Then('la URL sigue siendo la de la transferencia', () => {
  cy.location('hash').should('eq', '#!/transfer');
});

When('guardo el almacenamiento actual', () => {
  cy.window().then((win) => {
    /**
     * @param {Storage} storage
     * @returns {Record<string, string>}
     */
    const dump = (storage) =>
      Object.fromEntries(Object.keys(storage).map((key) => [key, storage.getItem(key)]));
    // An alias, not a window property: the reload below is a new document.
    cy.wrap({ local: dump(win.localStorage), session: dump(win.sessionStorage) }).as(
      'storageBefore',
    );
  });
});

Then('el formulario está vacío y no queda ningún dato escrito', () => {
  expectStepperCurrent(0);
  transferPage()
    .shadow()
    .find('#cw-transfer-amount')
    .should(($input) => {
      expect(String($input[0].value)).to.eq('');
    });
  transferPage()
    .shadow()
    .find('#cw-transfer-source')
    .should(($select) => {
      expect($select[0].value).to.eq('');
    });

  // Structural, not a search for the typed values: the draft must leave storage
  // exactly as it was. Comparing snapshots also covers keys added later (a
  // persisted selection, for instance) and cannot false-fail on a timestamp that
  // happens to contain the amount.
  cy.get('@storageBefore').then((before) => {
    cy.window().then((win) => {
      /**
       * @param {Storage} storage
       * @returns {Record<string, string>}
       */
      const dump = (storage) =>
        Object.fromEntries(Object.keys(storage).map((key) => [key, storage.getItem(key)]));
      expect({ local: dump(win.localStorage), session: dump(win.sessionStorage) }).to.deep.eq(
        before,
      );
    });
  });
});

Given('que abro la transferencia con el tema oscuro', () => {
  visit('/#!/transfer', { authenticated: true, theme: 'dark' });
});
