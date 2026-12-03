/**
 * Visits the app with deterministic preferences, an optional seeded session and
 * waits until the router has activated the first page.
 *
 * The starting theme is pinned, like the language: without it the app follows the
 * machine's `prefers-color-scheme`, so a run on a dark desktop starts in dark and
 * every scenario that switches to light only exercises a dark→light transition.
 * That is a real behaviour, but it is not what these scenarios are about, and it
 * made the same specs pass at midday and fail at night.
 *
 * @param {string} [path]
 * @param {{authenticated?: boolean, theme?: 'light'|'dark'|'system'}} [options]
 * @returns {void}
 */
export function visit(path = '/', { authenticated = false, theme = 'light' } = {}) {
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.clear();
      win.localStorage.setItem('cw:lang', 'es');
      win.localStorage.setItem('cw:theme', theme);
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
