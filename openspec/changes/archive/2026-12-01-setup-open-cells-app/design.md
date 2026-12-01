# Design

## Context

Proyecto vacío (solo OpenSpec, `AGENTS.md` y `.nvmrc` con Node 24). Open Cells 1.x (`@open-cells/core`, requiere Node >= 22) está documentado con ejemplos en TypeScript y decoradores; aquí se traducen a JavaScript con `static properties`. fin-elements se consume desde `../fin-elements` y para este cambio debe estar implementado `setup-library-tooling` (tokens) y `add-foundation` (adaptador `fin-elements/open-cells`, `fin-button`, `fin-select`). Motivación y alcance: ver `proposal.md`; requisitos: ver `specs/`.

## Goals / Non-Goals

**Goals:**
- Una app arrancable, accesible, tematizable y traducible, con datos simulados y pruebas desde el primer commit.
- Que los cambios siguientes solo añadan páginas, data managers y handlers.

**Non-Goals:**
- Autenticación, rutas protegidas y cualquier pantalla de negocio.
- Optimización de rendimiento más allá de la carga diferida de páginas que ya aporta el router.

## Decisions

**Estructura**
```
index.html                       # landmarks, skip link, script de tema, <main id="app-content">
src/main.js                      # configura i18n y mocks, luego startApp
src/router/routes.js
src/config/app-config.js         # appConfig (formato es-CO/COP, apiBaseUrl, escenarios)
src/pages/{home,not-found}/<name>-page.js
src/components/cw-app-header/    # título, selector de tema, selector de idioma
src/shared/{cw-page.js,theme.js,i18n.js,storage.js}
src/data/{http-client.js,errors.js,health-manager.js}
src/mocks/{browser.js,node.js,handlers/,fixtures/,scenarios.js}
src/locales/{es.json,en.json}    # claves cw.*
scripts/build-locales.js         # fusiona src/locales + fin-elements -> public/locales/locales.json
cypress/e2e/features/*.feature, cypress/support/step_definitions/
```

1. **Arranque en `src/main.js`, no en un `app-index`.** La documentación usa un elemento `app-index` como contenedor, pero aquí el encabezado debe quedar fuera del contenedor de páginas para que el foco y los landmarks sean correctos: `index.html` tiene `<cw-app-header>` y `<main id="app-content">`, y `main.js` llama a `startApp({ mainNode: 'app-content', routes, appConfig })`. Desviación menor y justificada.
2. **JavaScript sin decoradores.** Las páginas declaran `static properties`, registran el elemento con `customElements.define` y usan JSDoc. Alternativa descartada: Babel o TypeScript solo para decoradores; contradice la regla del proyecto.
3. **`CwPage` como clase base de páginas.** Extiende `LitElement`, crea el `PageController` y en `onPageEnter` actualiza `document.title` (clave `cw.<página>.title`) y enfoca el `h1` (`tabindex="-1"`) tras el primer render. Un helper de título evita repetir esta lógica en cada página. Alternativa: el paquete `page-mixin` de Open Cells, cuya API no está documentada en el sitio; se reevalúa cuando se documente.
4. **Fallo de importación dinámica.** `action` de cada ruta captura el error y publica un estado de página de error con reintento, de modo que un chunk perdido (despliegue nuevo) no deje la pantalla en blanco.
5. **Tema sin parpadeo.** Un script inline en `<head>` lee `cw:theme` del almacenamiento y fija `data-fin-theme` antes del primer pintado; "sistema" elimina el atributo y delega en `prefers-color-scheme` de los tokens de fin-elements. `theme.js` expone `getTheme`, `setTheme` y publica en `ch-preferences`. Todo acceso a `localStorage` pasa por `storage.js` con `try/catch` y respaldo en memoria.
6. **i18n con `@open-cells/localize` y un `locales.json` fusionado.** `i18n.js` configura `setUrl`/`setLocalesHost` y `setWarnOnMissingKeys(true)` en desarrollo, y activa el adaptador `fin-elements/open-cells` para que los componentes usen los mismos textos. El script `build-locales.js` fusiona `src/locales/*.json` (claves `cw.*`) con el catálogo exportado como `fin-elements/locales.json` (claves `fin-elements.<componente>.<clave>`, p. ej. `fin-elements.fin-button.loading`) en un solo archivo, porque una sola petición es más simple y determinista que `setUseBundles(true)` con dos archivos; esta última queda como alternativa documentada. Una prueba de paridad compara las claves de `es` y `en`. La app es dueña de la carga: `main.js` espera `requestResources` (con un estado de carga accesible) antes de arrancar y, si falla, usa los textos de respaldo en español.
7. **Idioma y formato independientes.** El idioma (`es`/`en`) cambia los textos y `<html lang>` con `setLang`; el formato de montos y fechas sigue `es-CO`/COP desde `appConfig` y se aplica a fin-elements con `setFormatDefaults`, según el requisito del proyecto.
8. **Cliente HTTP único (`http-client.js`).** Envuelve `fetch` con base URL de `appConfig`, tiempo de espera con `AbortController`, y conversión de fallos en `DataError` (`network-error`, `timeout`, `client-error`, `server-error`). Una regla ESLint (`no-restricted-globals` para `fetch`, con excepción en `src/data/**` y `src/mocks/**`) impide su uso en otros sitios. Los data managers devuelven objetos de dominio.
9. **API simulada con MSW.** Se eligió MSW porque intercepta peticiones `fetch` reales (visibles en la pestaña de red), funciona igual en el navegador, en Vitest y en Cypress, y sirve la demo en GitHub Pages sin backend. Su coste es una dependencia de runtime (`msw`) y un service worker que debe registrarse con la ruta base de Vite (`import.meta.env.BASE_URL`). Alternativas: un adaptador `fetch` propio en `http-client.js` (sin dependencia pero sin peticiones reales ni interceptación en pruebas) o json-server (necesita proceso de servidor, inviable en Pages). Los handlers viven en `src/mocks/handlers/` y se comparten con Node mediante `setupServer`.
10. **Escenarios de simulación.** `scenarios.js` define "default", "slow", "server-error" y "empty" y los resuelve desde `?mock=` (antes del hash) o `cw:mock` en el almacenamiento; Cypress usa el parámetro de URL. Los handlers consultan el escenario activo para decidir latencia y respuesta. El estado mutable vive en memoria y se reinicia con la recarga o con `resetMockState()` en las pruebas.
11. **Pruebas unitarias con Vitest y happy-dom**, no en modo navegador como en fin-elements: aquí la mayor parte es lógica, data managers y render de páginas, y la fidelidad de estilos y foco la cubre Cypress en un navegador real, incluyendo axe. Si una prueba necesita estilos reales se mueve a Cypress. Alternativa: modo navegador de Vitest, más lento en CI sin aportar a este alcance.
12. **Cypress con `@badeball/cypress-cucumber-preprocessor` y esbuild**, features en `cypress/e2e/features/` y steps en `cypress/support/step_definitions/`; axe con `cypress-axe` ejecutado en ambos temas. El E2E corre contra `vite preview` del build, no contra el servidor de desarrollo, para parecerse a producción. Todos son dependencias de desarrollo.
13. **Consumo de fin-elements por enlace local** (`"fin-elements": "link:../fin-elements"`). En CI se hace checkout del repositorio hermano junto al de la app, se construye fin-elements (`pnpm install && pnpm run build`) y luego se instala la app. Alternativa: publicar `fin-elements` en npm, que queda fuera de alcance hasta que la librería esté estable; entonces se cambia a una versión publicada sin tocar el código.
14. **Deploy a Pages** con `base` de Vite tomada de la variable `VITE_BASE` (el nombre del repositorio en CI) y el enrutado por hash, que evita reglas de reescritura del servidor.
15. **Calidad** igual que en fin-elements: ESLint flat con `eslint-plugin-lit` y `eslint-plugin-wc`, Prettier, commitlint y husky con lint-staged, todo en `devDependencies`.
16. **Dependencias de runtime** (todas justificadas): `lit`, paquetes de Open Cells (el framework), `fin-elements` (la librería propia) y `msw` (API simulada en la demo).
17. **Nombre del paquete de la librería.** La planificación inicial lo llamaba `fin-ui`, pero fin-elements se publicó como el paquete `fin-elements`: los imports son `fin-elements`, `fin-elements/open-cells`, `fin-elements/locales.json`, `fin-elements/tokens.css` y `fin-elements/fin-<componente>`, y las claves de textos usan el prefijo `fin-elements.`. Los tags y eventos siguen con el prefijo `fin-`.
18. **Navegación programática sin tocar el router.** `navigate()` solo actúa cuando la transición anterior terminó (el router limpia su guarda al recibir `template-transition-end`). Las pruebas E2E esperan a que la plantilla de la página tenga `state="active"` antes de navegar; no se modifica `isNavigationInProgress` ni se reemplaza `Router.go`, para no interferir con el interceptor del que dependen `add-otp-login` y `add-transfer-flow`.

## Risks / Trade-offs

- [El service worker de MSW falla bajo la subruta de Pages o en navegadores que bloquean service workers] → Probarlo en un build local con `VITE_BASE`, verificar el deploy en una rama antes de fusionar y, si falla, usar el adaptador `fetch` propio como plan B sin cambiar los data managers.
- [Los ejemplos de Open Cells están en TypeScript y la API de `page-controller` podría diferir de lo leído] → Aislar el uso en `CwPage` y cubrirlo con pruebas de página.
- [El CI necesita construir fin-elements desde el repositorio hermano, que debe existir en la misma organización] → Documentarlo en el README y fallar con un mensaje claro si falta.
- [`@open-cells/core` exige Node >= 22 y cambia con frecuencia] → Fijar versiones exactas en `pnpm-lock.yaml`.
- [Las pruebas con happy-dom pueden pasar donde un navegador real fallaría] → Los flujos y la accesibilidad críticos se validan en Cypress.

## Migration Plan

Sin migración (proyecto nuevo). Rollback: revertir el merge de `feature/setup-open-cells-app`. El deploy a Pages solo se activa tras el primer merge a `main` y requiere habilitar Pages con fuente "GitHub Actions".

## Open Questions

- Nombre del repositorio de GitHub (define `VITE_BASE`); se asume `cells-wallet` y se confirma al crear el remoto sin alterar las specs.
