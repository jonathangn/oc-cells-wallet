import { Given, Then, When } from '@badeball/cypress-cucumber-preprocessor';
import { visit } from '../visit.js';

function loginPage() {
  return cy.get('login-page', { timeout: 10000 });
}

function documentInput() {
  return loginPage().shadow().find('fin-input').shadow().find('input');
}

function otpField() {
  return loginPage().shadow().find('fin-otp-input');
}

function otpInput() {
  return otpField().shadow().find('input').first();
}

function buttonByText(label) {
  return loginPage().shadow().contains('fin-button', label);
}

function clickSubmit() {
  loginPage()
    .shadow()
    .find('form fin-button')
    .shadow()
    .find('button')
    .then(($button) => {
      $button[0].click();
    });
}

function enterDocument(document) {
  documentInput().clear().type(document);
  clickSubmit();
  otpField().should('exist');
}

function enterCode(code) {
  otpInput().type(code);
}

function openScenarioLogin(scenario) {
  visit(`/?mock=${scenario}`, { authenticated: false });
}

Given('que abro el login con el escenario {string}', (scenario) => {
  openScenarioLogin(scenario);
});

Given('inicié sesión como el usuario de demostración', () => {
  visit('/login', { authenticated: false });
  enterDocument('1000000001');
  enterCode('123456');
  cy.get('home-page', { timeout: 10000 })
    .shadow()
    .find('.greeting')
    .should('contain.text', 'Ana Pérez');
});

When('ingreso el documento {string}', (document) => {
  documentInput().clear().type(document);
});

When('ingreso el documento {string} y continúo', (document) => {
  enterDocument(document);
});

When('ingreso el documento {string} y envío', (document) => {
  documentInput().clear().type(document);
  clickSubmit();
});

When('visito el login con sesión', () => {
  visit('/login', { authenticated: true });
});

Then('el documento {string} sigue en el campo', (document) => {
  documentInput().should('have.value', document);
});

When('ingreso el documento {string} con Enter', (document) => {
  documentInput().focus().type(`${document}{enter}`);
});

When('continúo', () => {
  clickSubmit();
});

When('ingreso el código {string}', (code) => {
  enterCode(code);
});

When('ingreso un código incorrecto tres veces', () => {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    otpInput().type('000000');
    if (attempt < 2) {
      otpInput().should('have.value', '');
    }
  }
});

When('pido un código nuevo', () => {
  buttonByText('Enviar un código nuevo')
    .should('exist')
    .shadow()
    .find('button')
    .should('not.be.disabled')
    .then(($button) => {
      $button[0].click();
    });
  otpField().should('exist');
  otpInput().should('have.value', '').and('have.focus');
});

When('reenvío el código cuando la espera termina', () => {
  buttonByText('Reenviar código')
    .should('exist')
    .shadow()
    .find('button')
    .should('not.be.disabled')
    .then(($button) => {
      $button[0].click();
    });
  loginPage()
    .shadow()
    .should(($page) => {
      expect($page.text()).to.contain('Enviamos un código a +57 ••• ••• 1234');
    });
  otpInput().should('have.value', '').and('have.focus');
});

Then(
  'ni el almacenamiento de la pestaña ni el persistente contienen el código {string}',
  (code) => {
    cy.window().then((win) => {
      const dump = (storage) =>
        Array.from({ length: storage.length }, (_, index) => {
          const key = storage.key(index);
          return `${key}=${storage.getItem(key)}`;
        }).join('\n');

      expect(dump(win.sessionStorage)).not.to.contain(code);
      expect(dump(win.localStorage)).not.to.contain(code);
    });
  },
);

When('espero a que el código venza', () => {
  loginPage()
    .shadow()
    .should(($page) => {
      expect($page.text()).to.contain('El código venció');
    });
});

When('espero a que termine el bloqueo', () => {
  loginPage()
    .shadow()
    .should(($page) => {
      expect($page.text()).to.contain('Ya puedes pedir un código nuevo');
    });
});

When('espero a que la sesión venza', () => {
  cy.get('login-page', { timeout: 9000 })
    .shadow()
    .should(($page) => {
      expect($page.text()).to.contain('Tu sesión venció');
    });
});

When('cierro sesión', () => {
  cy.get('cw-app-header')
    .shadow()
    .find('fin-button')
    .should('contain.text', 'Cerrar sesión')
    .shadow()
    .find('button')
    .then(($button) => {
      $button[0].click();
    });
});

When('vuelvo atrás', () => {
  cy.go('back');
  cy.get('#app-content > [state="active"]').should('exist');
});

When('recargo la página', () => {
  cy.reload();
  cy.get('#app-content > [state="active"]').should('exist');
});

When('visito el login con un viewport de 320 px', () => {
  cy.viewport(320, 800);
  visit('/login', { authenticated: false });
});

Then('veo el título {string}', (title) => {
  loginPage().shadow().find('h1').should('contain.text', title);
});

Then('veo la fase de código', () => {
  loginPage().shadow().find('h1').should('contain.text', 'Verifica tu identidad');
  loginPage()
    .shadow()
    .should(($page) => {
      expect($page.text()).to.contain('Enviamos un código a +57 ••• ••• 1234');
    });
});

Then('el campo del código tiene el foco', () => {
  otpInput().should('have.focus');
});

Then('el campo del código está vacío y enfocado', () => {
  otpInput().should('have.value', '').and('have.focus');
});

Then('el botón de reenviar está deshabilitado y muestra el tiempo restante', () => {
  buttonByText('Reenviar código').should('exist').shadow().find('button').should('be.disabled');
  loginPage()
    .shadow()
    .should(($page) => {
      expect($page.text()).to.match(/Reenviar código\s*\(\d+s\)/);
    });
});

Then('el campo del código está deshabilitado', () => {
  otpField().should('have.attr', 'disabled');
  otpInput().should('be.disabled');
});

Then('veo el mensaje {string}', (message) => {
  loginPage()
    .shadow()
    .should(($page) => {
      const pageText = $page.text();
      const otpError =
        $page[0].shadowRoot
          ?.querySelector('fin-otp-input')
          ?.shadowRoot?.querySelector('.field-error')?.textContent ?? '';
      const announcer = $page[0].ownerDocument.getElementById('cw-announcer')?.textContent ?? '';
      expect(`${pageText} ${otpError} ${announcer}`).to.contain(message);
    });
});

Then('veo el saludo con {string}', (name) => {
  cy.get('home-page', { timeout: 10000 }).shadow().find('.greeting').should('contain.text', name);
});

Then('la URL es el login', () => {
  cy.location('hash').should('match', /^#!\/login/);
});

Then('la URL conserva el destino', () => {
  cy.location('hash').then((hash) => {
    expect(decodeURIComponent(hash)).to.contain('redirect=/');
  });
});

Then('no queda contenido privado', () => {
  cy.get('#app-content').find('home-page').should('not.exist');
});

Then('el foco está en el título de inicio', () => {
  cy.get('home-page').shadow().find('h1').should('have.focus');
});

Then('el foco no está en el body', () => {
  cy.document().then((doc) => {
    expect(doc.activeElement?.tagName).not.to.equal('BODY');
  });
});
