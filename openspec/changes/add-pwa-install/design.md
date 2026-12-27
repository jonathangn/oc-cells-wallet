# Design

## Context

Ver `proposal.md`. Este cambio se apoya en `setup-open-cells-app` (`index.html` y build de Vite que usa `base: process.env.VITE_BASE || '/'`) y en `mock-api` (MSW). El deploy de GitHub Pages construye con `VITE_BASE` igual a `/<nombre-del-repo>/`, hoy `/oc-cells-wallet/`; en local se sirve en `/`.

Estado actual relevante:

- `index.html` ya tiene `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`, `<meta name="color-scheme" content="light dark">` y el script anti-flash que aplica `cw:theme` a `data-fin-theme` antes del primer pintado.
- `public/` contiene `favicon.svg` (círculo redondeado azul `#0284c7` con una billetera blanca), `mockServiceWorker.js` de MSW y los locales generados. `src/mocks/browser.js` registra `mockServiceWorker.js` con `${BASE_URL}mockServiceWorker.js`: en local su scope es `/` y en Pages `/oc-cells-wallet/`.
- Tokens vigentes de fin-elements (`../fin-elements/dist/tokens.css` y `src/styles/tokens/*.scss`): tema claro `--fin-color-primary: #1d4ed8`, `--fin-color-surface: #ffffff`, `--fin-color-surface-subtle: #f8fafc`; tema oscuro `--fin-color-primary: #60a5fa`, `--fin-color-surface: #0f172a`, `--fin-color-surface-subtle: #1e293b`.
- **#0284c7 no es un token de fin-elements**: es el relleno de `public/favicon.svg` y aparece como ejemplo de override en el README de fin-elements. Ver la decisión 3 y las preguntas abiertas.

Entorno disponible para generar iconos (sin instalar ni descargar nada): no hay `rsvg-convert`, ImageMagick ni Inkscape; `fin-elements` tiene Playwright 1.65.0 y `~/.cache/ms-playwright` incluye `chromium-1254` (revisión que Playwright espera) y su headless shell; se comprobó que `chromium.launch()` funciona.

Hallazgo sobre criterios de instalabilidad de Chrome en la documentación oficial:

- **web.dev — "What does it take to be installable?"** (última actualización 2024-09-19, https://web.dev/articles/install-criteria): para mostrar la promoción de instalación, Chrome exige HTTPS, un manifest con `short_name` o `name`, iconos de 192 px y 512 px, `start_url`, `display` en `fullscreen`/`standalone`/`minimal-ui`/`window-controls-overlay`, `prefer_related_applications` ausente o `false`, y heurísticas de uso (al menos una interacción y 30 s de visualización). **No aparece ningún requisito de service worker.**
- **Chrome for Developers — "Revisiting Chrome's installability criteria"** (2023-12-05, https://developer.chrome.com/blog/update-install-criteria): Chrome retiró el requisito de un service worker con método `fetch()` para instalar desde el menú en las versiones 108 (móvil) y 112 (escritorio); el algoritmo que muestra el *prompt* de instalación puede seguir pidiendo un handler `fetch()`, pero el botón propio (`beforeinstallprompt`) queda fuera de alcance.
- En iOS, "Add to Home Screen" de Safari usa el `<link rel="apple-touch-icon">` y el manifest (`name` y `display`) sin exigir service worker.

## Goals / Non-Goals

**Goals:**

- Que el mismo `manifest.webmanifest` y los mismos iconos funcionen sin cambios en `/` y en `/oc-cells-wallet/`, sin configurar el base en el manifest ni en los iconos.
- Verificar de forma automática los campos del manifest, la existencia y tamaño de los iconos y que el documento enlaza el manifest y los recursos correctos.
- Mantener `public/mockServiceWorker.js` como único service worker y no añadir dependencias de runtime.

**Non-Goals:**

- Offline, `beforeinstallprompt`, APK/TWA y cambios en fin-elements (ver `proposal.md` → Fuera de alcance).
- Internacionalizar el manifest: `lang` es "es" y el nombre "Cells Wallet" es marca; no hay claves i18n nuevas.
- Generar el manifest o los iconos en el build: son archivos estáticos commiteados.

## Decisions

1. **Manifest estático en `public/` con URLs relativas.** `public/manifest.webmanifest` se copia tal cual a `dist/`; Vite no reescribe su contenido. Por eso `id`, `start_url` y `scope` valen `"./"` y cada `icons[].src` es relativo (`icons/icon-192.png`): se resuelven contra la URL del manifest, así que funcionan igual en `/` y en `/oc-cells-wallet/`. Alternativa descartada: rutas absolutas (`/icons/...`), que fallarían en Pages porque Vite no toca el JSON del manifest.

2. **Enlaces root-relative en `index.html` que Vite reescribe con la base.** `<link rel="manifest" href="/manifest.webmanifest">` y `<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png">` se comportan como el favicon actual. Comprobado en un build con `VITE_BASE=/oc-cells-wallet/` en un proyecto mínimo con el Vite 8.4.0 del repo: Vite antepone la base al `href` de `link rel=icon`, `link rel=manifest` y `link rel=apple-touch-icon` (`/oc-cells-wallet/favicon.svg`, `/oc-cells-wallet/manifest.webmanifest`, `/oc-cells-wallet/icons/apple-touch-icon.png`) y no modifica el `content` de las metas `theme-color`. El build actual del repo con `VITE_BASE` ya reescribe `/favicon.svg` a `/oc-cells-wallet/favicon.svg`. No se añaden metas `apple-mobile-web-app-*`: el manifest cubre el nombre y `display`, y el `apple-touch-icon` cubre el icono de iOS.

3. **Colores desde los tokens de fin-elements.** El manifest lleva un solo `theme_color` y un solo `background_color`: se usan los del tema claro, `theme_color: "#1d4ed8"` (`--fin-color-primary`) y `background_color: "#f8fafc"` (`--fin-color-surface-subtle`, que es el fondo real de `html`/`body` en `src/styles/main.scss`). El tema oscuro se cubre en el documento con dos `<meta name="theme-color">`: `media="(prefers-color-scheme: light)" content="#1d4ed8"` y `media="(prefers-color-scheme: dark)" content="#60a5fa"`; los `content` no los reescribe Vite. **Aprobado en revisión**: se usan los tokens de fin-elements; `#0284c7` queda solo en el relleno de `public/favicon.svg` y en los iconos derivados de él.

4. **Iconos derivados de `public/favicon.svg`.** Se generan una vez y se commitean en `public/icons/`:
   - `icon-192.png` (192x192) y `icon-512.png` (512x512) con `purpose: "any"`, a partir del SVG del favicon.
   - `icon-maskable-512.png` (512x512) con `purpose: "maskable"`, fondo a sangre (`#0284c7`) y el glifo de la billetera dentro de la zona segura central (círculo del 80 %); los iconos maskable los recorta el lanzador a círculo/squircle.
   - `apple-touch-icon.png` (180x180), opaco (sin transparencia) y cuadrado porque iOS aplica su propio redondeo; se deriva del mismo dibujo.

   Generación con Playwright 1.65.0 de `fin-elements` y el Chromium 1254 ya presente en `~/.cache/ms-playwright` (no se instala ni descarga nada; comprobado que lanza). El script de generación es de un solo uso: no se añade dependencia ni a `package.json` ni a `vite.config.js`; los PNG son los artefactos que quedan.

5. **Sin service worker propio.** Según la documentación oficial (ver Context), Chrome no exige service worker para instalar: basta el manifest con `name`/`short_name`, iconos 192 y 512, `start_url`, `display` "standalone", `prefer_related_applications` ausente o `false` y HTTPS (o localhost). iOS tampoco lo exige para "Add to Home Screen". Además, un service worker ya existe en el ámbito de la app: `public/mockServiceWorker.js` de MSW, registrado con `BASE_URL`; registrar otro en el mismo scope es imposible y añadir `vite-plugin-pwa`/Workbox traería dependencias y precache (offline) fuera de alcance. Por tanto no se añade ninguno y `mockServiceWorker.js` sigue siendo el único.

6. **Responsabilidades.** No hay página nueva, data manager ni canal de Open Cells; por eso no cambian rutas, páginas ni estado compartido. `index.html` solo gana metadatos de instalación en el `<head>`; `public/` gana el manifest y los iconos; la app no lee el manifest en tiempo de ejecución.

7. **Verificación.**
   - Vitest (`src/pwa/manifest.test.js`): lee `public/manifest.webmanifest` y `index.html` con `node:fs`, valida los campos requeridos, `id`/`start_url`/`scope` relativos, colores y que cada `icons[].src` es relativo; para cada icono abre el PNG y lee su cabecera IHDR (firma y ancho/alto en bytes 16–23) para comprobar que existe y mide lo declarado en `sizes`; comprueba también el `apple-touch-icon` y los `theme-color` del documento y que `package.json` y `vite.config.js` no declaran `vite-plugin-pwa`, Workbox ni otro plugin de service worker. Sin dependencias nuevas para leer PNG.
   - Cypress: nueva feature `cypress/e2e/features/pwa-install.feature` con sus steps; comprueba que el documento tiene `<link rel="manifest">`, que la URL del enlace responde 200 y que el JSON del manifest tiene `name`/`display`/`icons`, y que los iconos declarados responden 200. No comprueba instalabilidad: el protocolo de automatización de Cypress apunta a la página del runner (sin manifest) y Electron devuelve `[]` aunque no haya manifest.
   - Build con subruta: se construye con `VITE_BASE=/oc-cells-wallet/`, se comprueba que `dist/index.html` referencia `/oc-cells-wallet/manifest.webmanifest` y `/oc-cells-wallet/icons/apple-touch-icon.png` igual que el favicon, y además se sirve `dist/` realmente bajo `/oc-cells-wallet/` en `127.0.0.1` (puerto 4174 u otro libre; nunca se mata un proceso que ocupe el 4173) para comprobar con peticiones HTTP que `/oc-cells-wallet/manifest.webmanifest` y cada icono declarado responden 200. Mirar sólo los archivos en `dist/` no es suficiente.
   - Instalabilidad (una vez, manual): ni Electron (Cypress) ni el headless shell de Playwright sirven para comprobarla porque devuelven `{"installabilityErrors":[]}` incluso en una página sin manifest. Se verificó una vez a mano con Chromium completo en modo headless nuevo y perfil persistente: `chromium.launchPersistentContext(<directorio temporal>, { channel: 'chromium' })`, contra el build con `VITE_BASE=/oc-cells-wallet/` servido bajo `/oc-cells-wallet/` en `127.0.0.1`. La página de la app devolvió `{"installabilityErrors":[]}` y una página de control sin manifest devolvió `["no-manifest"]`. El script es temporal y no se commitea; no hay prueba automatizada de instalabilidad en CI.

8. **Documentación.** Una sección breve en `README.md` (en inglés, como el resto del README) con los pasos de instalación en Chrome Android y Safari iOS para la demo pública y la nota de local; sin capturas nuevas.

## Risks / Trade-offs

- [El manifest es estático y no puede seguir el tema claro/oscuro] → El `background_color` usa el token claro y las `meta theme-color` con `media` cubren la barra del navegador en ambos temas; la pantalla de splash instalada usará el color claro, aceptado para el MVP.
- [Los iconos se generan una vez con herramienta local y no en CI] → Los PNG se commitean y una prueba unitaria verifica existencia y dimensiones; la generación queda documentada en este diseño.
- [Si el entorno no tuviera Chromium local habría que descargarlo] → Comprobado que `chromium-1254` existe en `~/.cache/ms-playwright`; si faltara en otra máquina, se para y se consulta antes de instalar nada.
- [Alguien podría añadir un service worker o un plugin PWA y romper la regla] → La spec y la prueba unitaria fijan que no hay dependencias PWA y que `mockServiceWorker.js` es el único service worker; el `purpose: maskable` y la ausencia de offline están acotados en el proposal.
- [Un cambio futuro podría escribir rutas absolutas en el manifest y romper Pages] → La prueba unitaria exige que `icons[].src` sea relativo y el build con `VITE_BASE` lo comprueba.
- [La instalabilidad no se comprueba de forma automática en CI] → Electron y el headless shell devuelven `[]` incluso sin manifest; se verificó una vez a mano con Chromium completo en modo headless nuevo y perfil persistente, incluida una página de control sin manifest que devuelve `["no-manifest"]`, y el script no se commitea.

## Migration Plan

Sin migración de datos ni cambios de estado. Rollback: revertir el commit/rama `feature/add-pwa-install`; desaparecen manifest, iconos, enlaces del `<head>` y la sección del README, y la app vuelve a ser una SPA normal sin instalación. No hay dependencias nuevas que desinstalar.

