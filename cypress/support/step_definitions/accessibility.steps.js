import { Given, Then, When } from '@badeball/cypress-cucumber-preprocessor';
import { visit } from '../visit.js';

function themeSelect() {
  return cy.get('cw-app-header').shadow().find('fin-select').eq(0);
}

/**
 * Disables transitions and animations in the document and every open shadow root.
 *
 * A theme switch starts color transitions on every control. Headless Electron does
 * not advance them, so axe reads a halfway color as a contrast failure and the final
 * color never arrives. Disabling transitions first makes each color land immediately.
 * This affects only the audit; no application code changes.
 *
 * @param {Document} doc
 * @returns {void}
 */
function settleTransitions(doc) {
  const css = `*, *::before, *::after {
    transition: none !important;
    animation: none !important;
  }`;

  // Every call walks the whole tree. A page can render new components after an
  // earlier freeze (the transfer form's next step does), so stopping at a root
  // that already has the style would leave their shadow roots transitioning.
  // Adding the style to a root mid-transition also cancels that transition.
  const applyTo = (root) => {
    if (!root.querySelector('style[data-cy-settle]')) {
      const style = doc.createElement('style');
      style.setAttribute('data-cy-settle', 'true');
      style.textContent = css;
      (root.head ?? root).appendChild(style);
    }

    for (const element of root.querySelectorAll('*')) {
      if (element.shadowRoot) {
        applyTo(element.shadowRoot);
      }
    }
  };

  applyTo(doc);
}

/**
 * Freezes transitions, then switches the theme, so the new colors apply at once.
 *
 * @param {'light'|'dark'} theme
 * @returns {void}
 */
function selectTheme(theme) {
  cy.document().then((doc) => settleTransitions(doc));
  themeSelect().shadow().find('select').select(theme, { force: true });
  cy.get('html').should('have.attr', 'data-fin-theme', theme);
}

When('activo el tema claro', () => {
  selectTheme('light');
});

When('activo el tema oscuro', () => {
  selectTheme('dark');
});

Then('la página no tiene violaciones graves de accesibilidad', () => {
  // Freeze before injecting axe: the last theme switch starts 0.15 s color
  // transitions, and headless Electron does not always finish them in time, so
  // axe would read a halfway color as a contrast failure.
  cy.document().then((doc) => settleTransitions(doc));
  cy.injectAxe();
  cy.checkA11y(
    null,
    {
      includedImpacts: ['serious', 'critical'],
    },
    (violations) => {
      if (violations.length > 0) {
        // Surface the rule and node so a CI-only failure is diagnosable.
        const summary = violations.map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          help: violation.help,
          nodes: violation.nodes.map((node) => ({
            target: node.target,
            html: node.html,
            summary: node.failureSummary,
          })),
        }));
        cy.task('log', JSON.stringify(summary, null, 2));
        throw new Error(JSON.stringify(summary));
      }
    },
  );
});

When('visito la ruta raíz con un viewport de 320 px', () => {
  cy.viewport(320, 800);
  visit('/', { authenticated: true });
});

Then('no hay desplazamiento horizontal', () => {
  cy.document().then((doc) => {
    expect(doc.documentElement.scrollWidth).to.be.at.most(320);
  });
});

Given('que abro la aplicación con el tema oscuro', () => {
  visit('/', { authenticated: true, theme: 'dark' });
});

/**
 * Reads the theme actually applied to the document. Literal sentences rather than
 * `{string}`, because these carry no quotes, and registered once: the preprocessor
 * matches regardless of the keyword, so registering them per keyword resolves to
 * several definitions.
 *
 * @param {string} theme
 * @returns {void}
 */
function appliedTheme(theme) {
  cy.get('html').should('have.attr', 'data-fin-theme', theme);
}

Then('el tema aplicado es oscuro', () => appliedTheme('dark'));
Then('el tema aplicado es claro', () => appliedTheme('light'));
