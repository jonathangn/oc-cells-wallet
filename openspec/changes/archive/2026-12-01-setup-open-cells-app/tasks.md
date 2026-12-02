# Tasks

## 1. Proyecto base

- [x] 1.1 Crear rama `feature/setup-open-cells-app` desde `develop`; crear `package.json` (name `cells-wallet`, type module, `engines` según `.nvmrc`, dependencias de runtime justificadas en el design) y `pnpm-workspace.yaml` si hace falta aprobar scripts de instalación; verificar con `pnpm install` sin errores y que `fin-elements` resuelve vía `link:../fin-elements`
- [x] 1.2 Crear `vite.config.js` (base desde `VITE_BASE`, alias, `BASE_URL` para el service worker, versión de `package.json` expuesta al build) e `index.html` con landmarks, enlace de salto y `<main id="app-content">`; verificar que `pnpm run dev` sirve la página sin errores en consola
- [x] 1.3 Configurar ESLint (flat config con plugins lit y wc, JSDoc, regla `no-restricted-globals` para `fetch` fuera de `src/data/` y `src/mocks/`), Prettier respetando `.editorconfig`, scripts `lint`, `format`, `format:check`; verificar que lint falla con un `fetch` en una página de prueba y pasa al revertirlo
- [x] 1.4 Configurar commitlint y husky (`commit-msg`, `pre-commit` con lint-staged); verificar que "cambios varios" se rechaza y "chore: add eslint config" se acepta

## 2. Arranque y rutas (app-shell)

- [x] 2.1 Crear `src/config/app-config.js` (formato es-CO/COP, `apiBaseUrl`, escenarios) y `src/main.js` con `startApp({ mainNode, routes, appConfig })`; verificar con una prueba unitaria de `getConfig` y que la app arranca en el navegador
- [x] 2.2 Crear `src/router/routes.js` (`/` → `home`, `/not-found` con `notFound`) con importación dinámica y captura de fallos que muestra el estado de error con reintento; verificar con pruebas unitarias de la definición de rutas y del manejo de una importación fallida
- [x] 2.3 Implementar `CwPage` (`PageController`, título del documento, foco al `h1`) y `shared/storage.js`; verificar con pruebas unitarias de título, foco tras el render y del respaldo cuando `localStorage` lanza
- [x] 2.4 Implementar la página `home` (título, bienvenida, versión visible) y sus estados; verificar con pruebas unitarias de render, un único `h1` y la versión
- [x] 2.5 Implementar la página `not-found` con enlace de regreso; verificar con pruebas unitarias del enlace y del título
- [x] 2.6 Publicar y consumir `ch-preferences` como canal compartido y comprobar la suscripción tardía; verificar con una prueba unitaria que un suscriptor tardío recibe el último valor
- [x] 2.7 Estilos base con Sass y tokens `--fin-*` (layout mobile first, sin desbordamiento desde 320 px, foco visible, `prefers-reduced-motion`); verificar con una prueba E2E de 320 px sin desplazamiento horizontal (se completa en el grupo 6)

## 3. Preferencias: tema e idioma (app-preferences)

- [x] 3.1 Implementar `shared/theme.js` (claro, oscuro, sistema; `data-fin-theme`; publicación en `ch-preferences`) y el script inline anti-parpadeo en `index.html`; verificar con pruebas unitarias de cada modo, de "sistema" sin atributo y de almacenamiento bloqueado
- [x] 3.2 Crear `src/locales/es.json` y `en.json` (claves `cw.*`), `scripts/build-locales.js` que los fusiona con el catálogo de fin-elements, y la prueba de paridad de claves; verificar que el script genera `public/locales/locales.json` y que la prueba falla al quitar una clave
- [x] 3.3 Implementar `shared/i18n.js` (`setUrl`, carga previa de recursos, idioma inicial, `setLang`, adaptador `fin-elements/open-cells`, respaldo en español si falla la carga) y el estado de carga accesible en `main.js`; verificar con pruebas unitarias de idioma inicial (`fr-FR`, `en-US`, guardado), cambio de idioma y fallo de carga
- [x] 3.4 Implementar `cw-app-header` con los selectores de tema e idioma (`fin-select`/`fin-button`), región `aria-live` y textos traducidos; verificar con pruebas unitarias de cambio de tema e idioma, nombre accesible y anuncio del cambio
- [x] 3.5 Aplicar el formato regional de `appConfig` a fin-elements con `setFormatDefaults`; verificar con una prueba unitaria de que un monto de fin-elements usa es-CO/COP

## 4. Capa de datos y API simulada (mock-api)

- [x] 4.1 Implementar `src/data/errors.js` (`DataError`) y `http-client.js` (base URL, tiempo de espera, conversión de fallos); verificar con pruebas unitarias de éxito, 500, 4xx, fallo de red y tiempo agotado
- [x] 4.2 Implementar `health-manager.js` y el handler `GET /api/v1/health` con `src/mocks/handlers/`; verificar con una prueba unitaria usando el simulador en Node (`src/mocks/node.js`)
- [x] 4.3 Implementar `scenarios.js` ("default", "slow", "server-error", "empty"; `?mock=` y `cw:mock`; escenario desconocido con advertencia) y la latencia configurable; verificar con pruebas unitarias de cada escenario y de latencia 0 en pruebas
- [x] 4.4 Crear fixtures ficticios deterministas (personas, cuentas, movimientos) en `src/mocks/fixtures/` y `resetMockState()`; verificar con pruebas de reproducibilidad y de que ningún número de cuenta es válido para una entidad real (formato ficticio documentado)
- [x] 4.5 Registrar el service worker de MSW con `BASE_URL` (`public/mockServiceWorker.js`, `src/mocks/browser.js`) y arrancarlo antes de `startApp`; verificar en un build local servido bajo la subruta que `GET /api/v1/health` se intercepta

## 5. Pruebas unitarias

- [x] 5.1 Configurar Vitest con happy-dom, el simulador en Node, scripts `test` y `test:coverage`; verificar que `pnpm test` corre las pruebas existentes en verde y que el reporte se genera en `coverage/`

## 6. E2E con BDD

- [x] 6.1 Configurar Cypress con `@badeball/cypress-cucumber-preprocessor` y esbuild, `cypress.config.js` contra `vite preview`, y el script `e2e`; verificar que un escenario de ejemplo corre en modo headless
- [x] 6.2 Escribir `cypress/e2e/features/app-shell.feature` ("La aplicación arranca", ruta inexistente, cambio de idioma y de tema) con sus steps en `cypress/support/step_definitions/`; verificar que los escenarios pasan
- [x] 6.3 Añadir `cypress-axe` y el escenario de accesibilidad de `home` en tema claro y oscuro, y el escenario de 320 px sin desplazamiento horizontal; verificar que pasan sin violaciones serias o críticas

## 7. CI/CD y documentación

- [x] 7.1 Crear `.github/workflows/ci.yml` (PR a `develop` y `main`: checkout de fin-elements hermano y build de fin-elements, `pnpm install --frozen-lockfile`, lint, format:check, test, build, E2E headless) con `node-version-file: .nvmrc` y caché de Cypress; verificar con `actionlint` o ejecutando el workflow en un PR de prueba
- [x] 7.2 Crear `.github/workflows/deploy-pages.yml` (push a `main`, `VITE_BASE`, permisos mínimos, `upload-pages-artifact` y `deploy-pages`); verificar con `actionlint` y que el disparador excluye `feature/*`
- [x] 7.3 Escribir `README.md` en inglés (preparación con fin-elements hermano, scripts, estructura, tema e idioma, API simulada y escenarios, BDD, Gitflow, Conventional Commits, activar Pages con fuente "GitHub Actions"); verificar siguiendo el README en un checkout limpio sin pasos no documentados
- [x] 7.4 Verificación final: ejecutar `pnpm run lint`, `pnpm run format:check`, `pnpm test`, `pnpm run build` y `pnpm run e2e`; verificar que todo termina en verde localmente y en GitHub Actions

## Estado al archivar (2026-12-01)

- Verificación local en verde: `pnpm run lint`, `pnpm run format:check`, `pnpm test` (49 pruebas en 16 archivos), `pnpm run build`, `pnpm run e2e` (9 escenarios) y `openspec validate --strict`.
- Build bajo subruta (`VITE_BASE=/cells-wallet/`) verificado: el service worker de MSW se registra con ese alcance e intercepta `GET /api/v1/health`.
- 7.4 completada el 2026-12-02: el CI de GitHub Actions pasó en el PR jonathangn/oc-cells-wallet#1 (ejecución 46812194797: lint, formato, pruebas unitarias, build y los 9 escenarios E2E).
- El primer intento de CI (ejecución 46810293005) falló porque `vite preview` escuchaba en `localhost`, que en el runner resuelve a `::1`, mientras el E2E esperaba en `127.0.0.1`; se corrigió con `--host 127.0.0.1` en el script `preview` (`0a88ace`).
- Cypress no arranca con el prefijo `XDG_RUNTIME_DIR` (Electron no encuentra la pantalla Wayland); se ejecuta sin él.

## Workflow follow-up

- Verificación manual: habilitar GitHub Pages (fuente GitHub Actions), confirmar el nombre del repositorio y proteger `main` y `develop`.
- Resumir lo entregado y las pruebas que lo cubren antes de archivar el cambio.
