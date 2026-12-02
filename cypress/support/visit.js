/**
 * Visits the app with deterministic preferences, an optional seeded session and
 * waits until the router has activated the first page.
 *
 * @param {string} [path]
 * @param {{authenticated?: boolean}} [options]
 * @returns {void}
 */
export function visit(path = '/', { authenticated = false } = {}) {
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.clear();
      win.localStorage.setItem('cw:lang', 'es');
      win.sessionStorage.clear();
      if (authenticated) {
        const expiresAt = Date.now() + 900_000;
        win.sessionStorage.setItem(
          'cw:session',
          JSON.stringify({
            user: { id: 'p-001', name: 'Ana Pérez' },
            expiresAt,
            accessToken: `mock.p-001.${expiresAt}.1`,
          }),
        );
      }
    },
  });
  cy.get('#app-content > [state="active"]').should('exist');
}
