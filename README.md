# cells-wallet

Open source personal-finance SPA built with [Open Cells](https://github.com/open-cells/core)
(`@open-cells/core`, BBVA's open source Cells framework) and Lit 3. It uses the sibling
[`fin-elements`](https://github.com/jonathangn/oc-fin-elements) component library for all UI
primitives and keeps application-specific components under the `cw-` prefix.

The app is a public portfolio project: it behaves like a small banking app (OTP login,
accounts, movements, transfers in later changes) while demonstrating accessible, tested,
spec-driven front-end work.

## Prerequisites

- Node.js 24 (see `.nvmrc`)
- pnpm 12
- The `fin-elements` repository ([`oc-fin-elements`](https://github.com/jonathangn/oc-fin-elements))
  cloned **next to** this one, in a folder named `fin-elements`:

```text
projects/
  cells-wallet/
  fin-elements/
```

`fin-elements` is consumed through the local link `fin-elements: link:../fin-elements`, and its
`dist/` output must exist before installing this app.

## Getting started

```bash
# 0. Clone both repositories side by side
git clone https://github.com/jonathangn/oc-fin-elements.git fin-elements
git clone https://github.com/jonathangn/oc-cells-wallet.git cells-wallet

# 1. Build the component library
cd ../fin-elements
pnpm install
pnpm run build

# 2. Install and run the app
cd ../cells-wallet
pnpm install
pnpm run dev
```

The development server runs on `http://localhost:5173`. Language resources are generated into
`public/locales/locales.json` before `dev` and `build`.

## Scripts

| Command                  | Purpose                                                           |
| :----------------------- | :---------------------------------------------------------------- |
| `pnpm run dev`           | Start Vite, generating the merged locales first.                  |
| `pnpm run build`         | Generate locales and build the production bundle into `dist/`.    |
| `pnpm run preview`       | Serve the production build on `http://127.0.0.1:4173`.            |
| `pnpm run lint`          | Run ESLint (includes the rule that forbids `fetch` outside data). |
| `pnpm run format`        | Format the repository with Prettier.                              |
| `pnpm run format:check`  | Verify formatting without writing.                                |
| `pnpm test`              | Run unit tests with Vitest.                                       |
| `pnpm run test:coverage` | Run unit tests and write the report to `coverage/`.               |
| `pnpm run e2e`           | Build, serve with `vite preview` and run Cypress headless.        |
| `pnpm run e2e:open`      | Same, but open the Cypress runner.                                |

## Structure

```text
index.html                       Landmarks, skip link, anti-flash theme script
src/main.js                      i18n + mock API setup, then startApp
src/config/app-config.js         appConfig: es-CO/COP, API base URL, mock scenarios
src/router/routes.js             Hash routes and lazy page imports
src/pages/                       home and not-found pages
src/components/cw-app-header/    Theme and language controls
src/shared/                      CwPage base class, theme, i18n, storage, a11y helpers
src/data/                        HTTP client, typed errors, data managers
src/mocks/                       MSW handlers, fixtures, scenarios (browser and Node)
src/locales/                     Application texts (es, en) under the `cw.*` namespace
src/styles/                      Sass entry point using the --fin-* tokens
scripts/build-locales.js         Merges app and fin-elements catalogs
cypress/                         BDD features and step definitions
```

Pages own presentation only. All network access goes through `src/data/`; a data manager never
returns raw HTTP responses. Cross-page state travels through Open Cells channels (the app uses
the `ch-` prefix), never through globals.

## Theme

The header offers light, dark and system themes. The selection is stored in
`localStorage` under `cw:theme`; an inline script in `index.html` applies it before the first
paint, so a reload does not flash the wrong theme. “System” removes `data-fin-theme` and lets
fin-elements follow `prefers-color-scheme`. The app only overrides design tokens; it does not
style inside component shadow roots.

## Language and formatting

The app owns language loading through `@open-cells/localize`:

- Initial language: stored `cw:lang`, then the base language of `navigator.language` when it is
  `es` or `en`, then Spanish.
- Changing language updates `<html lang>`, all app texts and the fin-elements adapter without a
  reload.
- `scripts/build-locales.js` merges `src/locales/*.json` (`cw.*`) with
  `fin-elements/locales.json` (`fin-elements.*`) into one file for `es` and `en`. A unit test
  enforces key parity between both languages.
- If resources fail to load, Spanish fallback texts are used and a discreet announcement is
  made.

Texts change with the language; money and dates always use `es-CO` / `COP` from `appConfig`
(applied to fin-elements with `setFormatDefaults`).

## Simulated API

The app has no backend. MSW intercepts real browser requests under `/api/v1/`, so they are
visible in the Network panel and the production demo works on GitHub Pages.

- Scenarios: `default`, `slow`, `server-error` and `empty`.
- Activate one with `?mock=slow` (before the hash) or with `cw:mock` in local storage.
- Default latency is 300 ms; unit tests set it to 0.
- The service worker is generated in `public/mockServiceWorker.js`, copied from `msw`, and is
  registered with Vite's `BASE_URL` so it works under the Pages subpath.
- Fixtures are deterministic and fictional. Account numbers start with `9999` and are not valid
  for any real entity.
- Unit tests run the same handlers in Node with `setupServer` from `src/mocks/node.js`.

## End-to-end tests (BDD)

Cypress runs Gherkin features from `cypress/e2e/features/` against `vite preview`, with steps in
`cypress/support/step_definitions/`:

```bash
pnpm run e2e
```

Covered scenarios: app startup, unknown route, language switch, theme switch, axe accessibility
checks for `home` in both themes, and no horizontal scroll at 320 px.

## Git workflow

Gitflow: `main`, `develop`, `feature/*`, `release/*` and `hotfix/*`. Feature branches start from
`develop`; releases merge to `main`.

Commits follow Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `ci:`). Husky
runs commitlint on `commit-msg` and lint-staged on `pre-commit`.

## Continuous integration and Pages

`.github/workflows/ci.yml` runs lint, format check, unit tests, build and E2E on every pull
request into `develop` or `main`. It checks out `oc-fin-elements` into a sibling `fin-elements`
folder (its `develop` branch, or `main` for pull requests into `main`) and builds it before
installing this app.

`.github/workflows/deploy-pages.yml` builds and publishes the app on every push to `main`, using
`VITE_BASE=/<repository-name>/` and hash routing. To enable it:

1. Push the repository to GitHub. The live demo is served at
   `https://jonathangn.github.io/oc-cells-wallet/`.
2. Open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Protect `main` and `develop`, since CI runs on pull requests into both.

## Definition of done

Lint, formatting, unit tests, E2E tests and the build pass locally and in GitHub Actions, and
every spec scenario is covered by a test.
