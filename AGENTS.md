# AGENTS.md — cells-wallet

Open source personal-finance SPA built with Open Cells (`@open-cells/core`, BBVA's open source Cells framework) and Lit 3. Uses components from the sibling library `../fin-elements`.

## Workflow (OpenSpec, spec-driven)
- All work starts as an OpenSpec change: `/opsx:propose` → review → `/opsx:apply` → `/opsx:verify` → `/opsx:archive`.
- Project constraints live in `openspec/config.yaml` (`context` and `rules`). Read them before planning or coding.
- Do not implement anything that is not described in an approved change under `openspec/changes/`.

## Conventions
- Language: JavaScript ES2022 modules + JSDoc. No TypeScript in `src/`.
- Follow the Open Cells app anatomy: routes in `src/router/routes.js`, pages in `src/pages/`, app bootstrap with `startApp`.
- Pages handle presentation; data access lives in separate data-manager modules (`src/data/`) talking to a mock API. Components never call `fetch` directly.
- Shared state and cross-page communication through Open Cells channels and controllers, not globals.
- UI primitives come from `fin-elements`; app-specific components use the `cw-` prefix.
- Accessibility WCAG 2.1 AA is part of "done".

## Testing
- Unit: Vitest (Jest-compatible API).
- E2E: Cypress with BDD scenarios in Gherkin (`cypress/e2e/**/*.feature`) for critical flows (login with OTP, transfer).

## Git
- Gitflow: `main`, `develop`, `feature/*`, `release/*`, `hotfix/*`. Feature branches start from `develop`.
- Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `ci:`).

## Definition of done
Lint, unit and E2E tests and build pass locally and in GitHub Actions; spec scenarios covered by tests.
