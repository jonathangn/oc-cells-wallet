## Why

cells-wallet no tiene código: antes de construir login, cuentas y transferencias hace falta una app Open Cells arrancable con enrutado, preferencias de tema e idioma, una capa de datos con API simulada y pruebas y CI desde el primer commit. Este cambio deja esa base lista para que los siguientes cambios (`add-otp-login`, `add-accounts-dashboard`, `add-transfer-flow`) solo añadan páginas.

## What Changes

- App base con Open Cells: `index.html` con landmarks y enlace de salto, arranque con `startApp` (`mainNode` y `routes`), enrutado por hash, configuración propia con `appConfig` y páginas `home` y `not-found`.
- Clase base de página (`CwPage`) con `PageController`: título del documento, foco en el encabezado principal al entrar y anuncio accesible del cambio de página.
- Encabezado de la app con controles de tema (claro, oscuro, sistema) e idioma (es, en), persistidos y aplicados sin parpadeo; i18n con `@open-cells/localize` y el adaptador `fin-elements/open-cells`, con un único `locales.json` generado (textos de la app y de fin-elements).
- Capa de datos: cliente HTTP único, errores tipados, patrón de data managers y API simulada con MSW (fixtures ficticios, latencia y escenarios de error configurables).
- Calidad: ESLint (incluida la regla que impide `fetch` fuera de `src/data/`), Prettier, commitlint y husky; Vitest para pruebas unitarias; Cypress con escenarios BDD en Gherkin (smoke y accesibilidad con axe).
- CI en GitHub Actions (lint, formato, unitarias, build y E2E headless en cada PR; deploy a GitHub Pages en `main`) y README en inglés.

## Capabilities

### New Capabilities
- `app-shell`: arranque de la app, rutas, páginas base, accesibilidad de navegación y configuración.
- `app-preferences`: tema claro/oscuro e idioma es/en con persistencia, sin parpadeo y con textos traducidos.
- `mock-api`: cliente HTTP, data managers y API simulada con fixtures y escenarios de error.
- `quality-pipeline`: lint, formato, pruebas unitarias, E2E con BDD, commits y CI/CD.

### Modified Capabilities
<!-- Ninguna: el proyecto no tiene specs previos. -->

## Impact

- Archivos nuevos en la raíz: `package.json`, `vite.config.js`, `vitest.config.js`, `cypress.config.js`, configs de ESLint/Prettier/commitlint, `.github/workflows/`, `README.md`, `index.html`.
- Código nuevo en `src/` (`main.js`, `router/`, `config/`, `pages/`, `components/`, `shared/`, `data/`, `mocks/`, `locales/`), `public/` y `cypress/`.
- Dependencias de runtime: `lit`, `@open-cells/core`, `@open-cells/page-controller`, `@open-cells/element-controller`, `@open-cells/localize`, `fin-elements` (enlace local a `../fin-elements`) y `msw` (necesario en la demo desplegada porque no hay backend; justificado en `design.md`).
- Depende de `setup-library-tooling` y `add-foundation` de fin-elements (tokens, `fin-button`, `fin-select`, adaptador de i18n).
- Requisitos de la oferta cubiertos: Cells, ES6, Web Components, Sass, testing unitario y E2E, BDD, CI, Gitflow.

## Fuera de alcance

- Login con OTP, sesión e interceptor de rutas protegidas (`add-otp-login`).
- Cuentas, movimientos y transferencias, y los endpoints de la API simulada correspondientes (cambios posteriores).
- Transiciones de página animadas, PWA y modo sin conexión.
- Más idiomas que es y en, y formato regional distinto de es-CO/COP.
- Backend real, analítica y monitoreo.
