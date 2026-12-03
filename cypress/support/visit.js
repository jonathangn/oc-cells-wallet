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
 * The starting point is always a fresh document. A `cy.visit` whose URL differs only
 * in the hash does not reload, so `onBeforeLoad` never runs and the seeded theme and
 * session are silently ignored. The blank page in between forces a real load.
 *
 * @param {string} [path]
 * @param {{authenticated?: boolean, theme?: 'light'|'dark'|'system'}} [options]
 * @returns {void}
 */
export function visit(path = '/', { authenticated = false, theme = 'light' } = {}) {
  // A blank page first makes every visit a real load, even when only the hash
  // differs from the previous URL, so `onBeforeLoad` always runs.
  cy.visit('about:blank');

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

  // Startup waits on the mock service worker, the locale bundle and the router, and
  // under a full suite run that is occasionally slower than the default 4 s. When it
  // does not arrive, report what the app logged: console.error is stubbed, so
  // without this the failure says only that no page appeared.
  cy.document({ timeout: 10000 }).should((doc) => {
    const active = doc.getElementById('app-content')?.querySelector('[state="active"]');
    if (!active) {
      const reported = doc.defaultView?.__consoleErrors ?? [];
      const detail = reported.length ? ` Reported: ${reported.join(' | ')}` : '';
      throw new Error(`The app did not activate a page.${detail}`);
    }
  });
}
