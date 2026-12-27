## Why

El demo de Cells Wallet debe sentirse como una app bancaria real, no sólo dentro de una pestaña. Hoy se puede usar en el móvil, pero no se puede instalar: en Chrome Android no aparece "Install app" y en Safari iOS no hay icono propio al añadirlo a la pantalla de inicio. Hacerlo instalable mejora la demo pública de GitHub Pages y la local sin backend ni service worker propio, y refuerza el parecido con un producto real.

## What Changes

- `public/manifest.webmanifest` con `name` "Cells Wallet", `short_name`, `lang` "es", `display` "standalone", `id`, `start_url` y `scope` relativos (`"./"`) para funcionar bajo cualquier base, y `theme_color`/`background_color` tomados de los tokens de fin-elements.
- Iconos PNG derivados de `public/favicon.svg` (192, 512 y un 512 `maskable`) más un `apple-touch-icon` de 180 px, generados una sola vez con el Chromium local y commiteados.
- `index.html` con `<link rel="manifest">`, `<link rel="apple-touch-icon">` y `<meta name="theme-color">` para tema claro y oscuro mediante `media`; Vite reescribe esas rutas con el `base` del build.
- Sin service worker nuevo: no se añade `vite-plugin-pwa` ni Workbox, y `public/mockServiceWorker.js` de MSW sigue siendo el único service worker en el ámbito de la app.
- Pruebas: una prueba Vitest que parsea el manifest, valida los campos requeridos y comprueba que cada icono existe con el tamaño declarado; un escenario Cypress que comprueba el enlace al manifest y que el manifest se sirve con 200; y verificación de un build con `VITE_BASE=/oc-cells-wallet/`.
- Una sección breve en `README.md` para instalar la demo pública desde Chrome Android y Safari iOS.

## Capabilities

### New Capabilities
- `pwa-install`: instalación del demo como aplicación web (manifest, iconos, metadatos de instalación en el documento y ausencia de service worker propio).

### Modified Capabilities
<!-- Ninguna: `app-shell` (documento), `mock-api` (service worker de MSW) y `quality-pipeline` (build con VITE_BASE) no cambian sus requisitos; el cambio los aprovecha. -->

## Impact

- Archivos nuevos: `public/manifest.webmanifest`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/icon-maskable-512.png`, `public/icons/apple-touch-icon.png`, `src/pwa/manifest.test.js`, `cypress/e2e/features/pwa-install.feature` y `cypress/support/step_definitions/pwa-install.steps.js`.
- Modifica: `index.html` (metadatos de instalación en el `<head>`) y `README.md` (sección de instalación).
- Sin dependencias de runtime nuevas ni plugins de Vite; los iconos se generan una vez con Playwright y Chromium ya disponibles en el entorno y se commitean.
- Depende de `setup-open-cells-app` (`index.html`, build de Vite con `VITE_BASE`) y de `mock-api` (`public/mockServiceWorker.js`).
- Requisitos de la oferta cubiertos: testing unitario (Vitest), E2E y BDD (Cypress), CI (build con base de repositorio en Pages) y Gitflow.

## Fuera de alcance

- Soporte offline: caché de recursos, fallback sin conexión y precache.
- Botón o banner de instalación propio y el evento `beforeinstallprompt`.
- Empaquetado como APK/TWA o publicación en tiendas.
- Cambios en `fin-elements` (tokens, componentes o iconos).
- Capturas (`screenshots`), atajos (`shortcuts`), `share_target`, notificaciones push y protocol handlers del manifest.
- Un service worker propio, `vite-plugin-pwa` o Workbox.
