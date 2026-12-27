# cells-wallet

Open source personal-finance SPA built with [Open Cells](https://github.com/open-cells/core)
(`@open-cells/core`, BBVA's open source Cells framework) and Lit 3. It uses the sibling
[`fin-elements`](https://github.com/jonathangn/oc-fin-elements) component library for all UI
primitives and keeps application-specific components under the `cw-` prefix.

The app is a public portfolio project: it behaves like a small banking app (OTP login,
accounts, movements and transfers) while demonstrating accessible, tested,
spec-driven front-end work.

**Live demo:** https://jonathangn.github.io/oc-cells-wallet/ — sign in with document
`1000000001` and code `123456`. All data is fictional and the API is simulated in the browser.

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
# Clone both repositories side by side
git clone https://github.com/jonathangn/oc-fin-elements.git fin-elements
git clone https://github.com/jonathangn/oc-cells-wallet.git cells-wallet

# Build the component library
cd fin-elements
pnpm install
pnpm run build

# Install and run the app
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
src/main.js                      i18n, mock API, session restore, interceptor, startApp
src/config/app-config.js         appConfig: es-CO/COP, API base URL, mock scenarios
src/router/routes.js             Hash routes (login public; home, account-detail, transfer private)
src/router/interceptor.js        Auth interceptor for Open Cells navigation
src/pages/                       login, home (dashboard), account-detail, transfer and not-found pages
src/components/cw-app-header/    Theme, language and session controls
src/components/cw-transaction-detail/  Movement detail dialog (native <dialog>)
src/components/cw-confirm-dialog/      Leave confirmation dialog (native <dialog>)
src/shared/                      CwPage, session, selected account, leave guard, route access, i18n, theme
src/data/                        HTTP client, auth, accounts, transactions and transfers managers
src/mocks/                       MSW handlers (health, auth, accounts, transfers), fixtures, scenarios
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

- Scenarios: `default`, `slow`, `server-error`, `empty`, `fast-timers` and
  `transfer-lost-response`. `server-error` and `empty` affect the accounts and transfer resources
  too: the dashboard shows the error with retry, or no accounts and no movement list, and the
  transfer page offers a retry or the “no accounts” notice.
- `transfer-lost-response` processes the first transfer but fails its response with a network
  error, so the retry with the same `Idempotency-Key` returns the created transfer and never
  duplicates it.
- Activate one with `?mock=slow` (before the hash) or with `cw:mock` in local storage.
- Default latency is 300 ms; unit tests set it to 0.
- `fast-timers` shortens OTP, resend, block and session times for E2E: code 3 s, resend 2 s,
  block 3 s and session 5 s.
- The service worker is generated in `public/mockServiceWorker.js`, copied from `msw`, and is
  registered with Vite's `BASE_URL` so it works under the Pages subpath.
- Fixtures are deterministic and fictional. Account numbers start with `9999` and are not valid
  for any real entity. Movement dates are generated relative to today, so the lists always show
  “Hoy” and “Ayer”.
- Accounts endpoints: `GET /api/v1/accounts`, `GET /api/v1/accounts/:id` and
  `GET /api/v1/accounts/:id/transactions?limit=n` (20 by default, 50 at most). All of them
  answer 401 without a valid token and 404 `not-found` for an account of another person.
- Unit tests run the same handlers in Node with `setupServer` from `src/mocks/node.js`.

## Demo credentials

The login uses fictional data only:

- Document: **1000000001**
- One-time code: **123456**
- Person: **Ana Pérez**

The auth simulator applies realistic rules: the code expires after 120 seconds, resend is
available after 30 seconds, three wrong codes block the challenge for 300 seconds and the session
lasts 900 seconds. `?mock=fast-timers` uses 3, 2, 3 and 5 seconds respectively. None of these
values belongs to a real person or service.

## Login and session

`login` (`#!/login`) is public; every other route is private and guarded by the Open Cells
interceptor, which returns the person to the route they asked for after signing in.

- Two steps: a 10-digit document, then a six-digit code in `fin-otp-input`
  (`autocomplete="one-time-code"`) that verifies on the last digit, pasted codes included.
- Wrong codes show the attempts left and three failures block the challenge with a countdown.
  An expired code or a block offers a new code without retyping the document.
- The session lives in `sessionStorage` with an opaque fictional token: it survives a reload but
  not a new tab, and the code is never stored. Signing out or expiry clears it and every data
  cache.
- `viewLimit: 1` removes the previous page from the DOM, so no private content is left hidden
  after signing out, and the back button cannot reopen it.

## Accounts dashboard

`home` (`#!/`) shows one `fin-account-card` per account, with the number masked and the balance
hidden, and the five latest movements of the selected account.

- The selection travels on the `ch-selected-account` channel and survives navigation. Only the
  latest movements request may update the list, so switching accounts quickly never shows a stale
  response.
- Cards and movements load, fail and retry independently.
- `account-detail` (`#!/accounts/:accountId`) has its own not-found state. A movement opens
  `cw-transaction-detail`, a native modal `<dialog>` that returns focus to the row that opened it.

## Transfers

`transfer` (`#!/transfer`) has three steps, a confirmation and a receipt.

- Source and amount, then the recipient (own accounts or beneficiaries) with an optional note,
  then a masked summary. Going back keeps every value.
- Each step validates before moving on, focuses the first invalid field and announces
  “Step N of 3”.
- Each attempt carries one `Idempotency-Key`: a double click is ignored, and a retry after a lost
  response returns the same transfer instead of creating a second one.
- The receipt invalidates the account caches, so the dashboard shows the new balance.
- While a draft exists, leaving the page asks for confirmation. The draft is never stored.

The simulator enforces a 1 000 COP minimum, a 5 000 000 COP limit per transfer, insufficient
funds and an unavailable beneficiary. Every flow is specified scenario by scenario in
[`openspec/specs/`](openspec/specs/).

## End-to-end tests (BDD)

Cypress runs Gherkin features from `cypress/e2e/features/` against `vite preview`, with steps in
`cypress/support/step_definitions/`:

```bash
pnpm run e2e
```

The features cover startup, login, the dashboard, transfers and installability: the main paths,
validations, server errors, session expiry, the browser's back button, keyboard-only runs and the
loading, empty and error states. Axe audits every page and dialog in light and dark themes and in
Spanish and English, and the dashboard is checked for horizontal scroll at 320 px.

## Git workflow

Gitflow: feature branches start from `develop`, and releases are pull requests from `develop` into
`main`. Commits follow Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `ci:`).
Husky runs commitlint on `commit-msg` and lint-staged on `pre-commit`.

## Continuous integration and Pages

`.github/workflows/ci.yml` runs lint, format check, unit tests, build and E2E on every pull
request into `develop` or `main`. It checks out `oc-fin-elements` into a sibling `fin-elements`
folder (its `develop` branch, or `main` for pull requests into `main`) and builds it before
installing this app.

`.github/workflows/deploy-pages.yml` builds and publishes the app on every push to `main`, using
`VITE_BASE=/<repository-name>/` and hash routing. To deploy a fork, set **Settings → Pages →
Source** to **GitHub Actions**.

A change is done when lint, formatting, unit tests, E2E tests and the build pass locally and in
CI, and every spec scenario is covered by a test.

## Installing the demo as an app

The live demo at `https://jonathangn.github.io/oc-cells-wallet/` can be installed as a web app:

- **Chrome on Android:** open the demo, open the browser menu and choose **Install app**.
- **Safari on iOS:** open the demo, tap **Share** and choose **Add to Home Screen**.

The local preview (`http://localhost:4173/`) can also be installed from desktop Chrome; a phone
can't reach `localhost`. Offline use is out of scope.

## License

MIT — see [LICENSE](LICENSE).
