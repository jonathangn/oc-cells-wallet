/**
 * Visits the app with deterministic preferences and waits until it is ready.
 *
 * @param {string} [path]
 * @returns {void}
 */
export function visit(path = '/') {
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.clear();
      win.localStorage.setItem('cw:lang', 'es');
    },
  });
  cy.get('#app-content > [state="active"]').should('exist');
}
