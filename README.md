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

`login` (`#!/login`) is public; every other page is private and protected by the Open Cells
interceptor. Without a session, a private route redirects to `login` with a validated internal
`redirect` parameter; after signing in the person returns to that route, or to `home` when the
destination is external or unknown. A person with a session who opens `login` is sent to `home`.

- Phase one validates a 10-digit document before calling the API. Phase two uses
  `fin-otp-input` with `autocomplete="one-time-code"` and verifies automatically on the sixth
  digit, including pasted codes.
- Invalid codes show the remaining attempts and clear the field. Three failures block the
  challenge with a countdown. Expired codes and blocks offer a new code without losing the
  document. Resend is disabled during its countdown; announcements happen only when the wait
  starts and ends.
- The session is stored in `sessionStorage` (`cw:session`) with an opaque fictional token, so it
  survives a reload but not a new tab. The OTP is never stored. Closing the tab or signing out
  clears the session and every registered data-manager cache.
- The header shows the person's name and a translated “Sign out” button only with a session. On
  expiry the app clears the session and returns to `login` with `cw.session.expired`.
- `viewLimit: 1` removes the previous page from the DOM, so private content is not left hidden
  after signing out. The back button cannot reopen a private page without a session.
- The demo notice is controlled by `appConfig.demoMode` and can be disabled with
  `VITE_DEMO_MODE=false` at build time.

## Accounts dashboard

`home` (`#!/`) is the dashboard: the greeting, one `fin-account-card` per account with the number
masked and the balance hidden, and the five most recent movements of the selected account.

- Cards are selectable with the exclusivity controlled by the page: activating another card moves
  the selection, activating or deselecting the selected one keeps it.
- The selected account is published on the `ch-selected-account` channel (`{ accountId }`) and
  restored on return; if the remembered id no longer exists, the first account is used.
- Only the latest movements request may update the list, so switching accounts quickly never
  shows a late response for the previous one. Leaving the page cancels both requests.
- Sections have independent loading, empty and error states: a movements failure keeps the cards
  and offers a retry for the movements only.
- `Home` is still private, and `account-detail` (`#!/accounts/:accountId`) is private by default.
  It reads the identifier from the route parameters, updates `document.title` with the account
  name, publishes the account on `ch-selected-account` and has a dedicated not-found state.
- Selecting a movement opens `cw-transaction-detail`: a native `<dialog>` with `showModal()`, so
  the rest of the page is inert, focus is trapped and Escape closes it. Focus returns to the row
  that opened it.
- Managers keep an in-memory cache per resource that is dropped when the session ends; the
  transfer flow invalidates it so the dashboard shows new balances.

## Transfers

`transfer` (`#!/transfer`) is the second critical flow: three steps, a confirmation and a
receipt.

- Step 1 asks for the source (only savings and checking, with the masked number and no balance)
  and the amount in COP. Step 2 asks for the recipient in one grouped select (“My accounts”
  without the source, and “Beneficiaries”) plus an optional note of up to 40 characters. Step 3
  shows a masked summary. Going back keeps every value and the stepper only reopens completed
  steps.
- Step 1 validates the source and the amount (minimum, and not over the balance, which is never
  shown) and step 2 the recipient. A failed attempt focuses the first invalid field, and each
  step moves focus to its heading and announces “Step N of 3”.
- A transfer is sent with one `Idempotency-Key` per attempt: a repeat click is ignored, a retry
  reuses the key, and any edit of the data discards it. Business errors return to the step they
  belong to (`limit-exceeded` shows the formatted limit), and a network or server failure stays
  on step 3 with a retry.
- The receipt shows the reference, the amount, the date and the masked parties, focuses its
  title, announces it and invalidates the accounts and movements caches, so the dashboard shows
  the new balance and the movement on return.
- While a draft exists the exit guard is active: navigating away, by link or with the browser's
  back button, opens `cw-confirm-dialog`, and closing or reloading the tab triggers the browser's
  own warning. Cancelling the navigation also cancels the hash change, so the URL needs no patch,
  and a reload starts from an empty form because the draft is never stored.
- The draft never touches storage and is not logged; signing out clears it with the page.

The transfer simulator applies realistic rules: minimum 1 000 COP, 5 000 000 COP per transfer,
insufficient funds, the same account as origin and destination, an ineligible origin and an
unavailable destination (the blocked beneficiary is listed like the others and rejected by the
API). Beneficiaries, banks and numbers are fictional.

## End-to-end tests (BDD)

Cypress runs Gherkin features from `cypress/e2e/features/` against `vite preview`, with steps in
`cypress/support/step_definitions/`:

```bash
pnpm run e2e
```

Covered scenarios: app startup, unknown route, language switch, theme switch, login with the
demo code, wrong code and attempts, blocking, code expiry with resend, protected routes with
return, sign out (including the back button and private DOM removal), session expiry, reload
with a session, keyboard-only login, server errors, and the dashboard: masked cards, revealing a
balance, selection with its announcement, the movements link, the account detail, the movement
dialog opened and closed with the keyboard, the empty, error, loading and not-found states, and
the transfer flow: a successful transfer reflected in the dashboard, an own-account transfer, the
step 1 validations, insufficient funds, the limit, the blocked beneficiary, the double click, a
retry after a lost response, a server error, confirmed and cancelled exits, the browser's back
button with and without a draft, a reload that leaves no draft, going back a step with the data
kept, and a keyboard-only run.
Axe runs on `home`, the dashboard, the account detail, the movement dialog, the transfer flow and
the exit dialog in light/dark and Spanish/English, and the dashboard is checked for no horizontal
scroll at 320 px.

`visit()` pins the starting theme as well as the language. Without that, the suite followed the
machine's `prefers-color-scheme`: on a dark desktop every scenario started dark, a switch to light
only exercised a dark→light transition, and axe could read a color mid-transition. Each affected
feature still exercises dark→light explicitly, with a scenario that starts from
`visit(..., { theme: 'dark' })`. The audit freezes transitions in the document **and every open
shadow root** before switching the theme and before measuring, so the colors it reads are always
the final ones.

`visit()` also starts from `about:blank`: a `cy.visit` whose URL differs only in the hash does not
reload, so `onBeforeLoad` would not run and a seeded theme or session would be silently ignored.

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

## Installing the demo as an app

The live demo at `https://jonathangn.github.io/oc-cells-wallet/` can be installed as a web app:

- **Chrome on Android:** open the demo, open the browser menu and choose **Install app**.
- **Safari on iOS:** open the demo, tap **Share** and choose **Add to Home Screen**.

The local preview (`http://localhost:4173/`) can also be installed from desktop Chrome; a phone
can't reach `localhost`. Offline use is out of scope.

## Definition of done

Lint, formatting, unit tests, E2E tests and the build pass locally and in GitHub Actions, and
every spec scenario is covered by a test.

## License

MIT — see [LICENSE](LICENSE).
