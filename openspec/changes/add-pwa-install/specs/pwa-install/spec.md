# Spec Delta

## Purpose

Hacer que el demo de Cells Wallet se pueda instalar como aplicación web en Chrome Android y Safari iOS, tanto en local como en GitHub Pages, con manifest, iconos y metadatos del documento y sin un service worker propio.

## ADDED Requirements

### Requirement: Manifiesto web

La app SHALL servir `public/manifest.webmanifest` en `/manifest.webmanifest` como JSON con `name` "Cells Wallet", `short_name`, `lang` "es" y `display` "standalone", y MUST NOT incluir `prefer_related_applications` distinto de `false`.

#### Scenario: Manifest servido con los campos requeridos

- **GIVEN** la app servida en la ruta raíz
- **WHEN** se solicita el manifest enlazado por el documento
- **THEN** responde 200 con JSON cuyo `name` es "Cells Wallet", con `short_name`, `lang` "es" y `display` "standalone", sin `prefer_related_applications` o con `false`

### Requirement: URLs relativas del manifest

El manifest SHALL declarar `id`, `start_url` y `scope` como `"./"`, y cada `icons[].src` SHALL ser una ruta relativa al manifest (sin `/` inicial), para que el mismo archivo funcione en `/` y en la subruta `/oc-cells-wallet/` de GitHub Pages.

#### Scenario: Rutas independientes de la base

- **WHEN** se inspecciona el manifest
- **THEN** `id`, `start_url` y `scope` son `"./"` y ningún `icons[].src` empieza por `/`

#### Scenario: Build con subruta

- **GIVEN** un build con `VITE_BASE=/oc-cells-wallet/`
- **WHEN** se sirve `dist/` bajo `/oc-cells-wallet/` en `127.0.0.1` y se solicitan el manifest y cada icono declarado
- **THEN** `/oc-cells-wallet/manifest.webmanifest` responde 200 y cada icono declarado en el manifest responde 200

### Requirement: Colores del manifest

`theme_color` y `background_color` del manifest SHALL tomarse de los tokens de fin-elements del tema claro: `theme_color` del primario (`#1d4ed8`) y `background_color` de la superficie sutil (`#f8fafc`).

#### Scenario: Colores desde los tokens

- **WHEN** se inspecciona el manifest
- **THEN** `theme_color` es `#1d4ed8` y `background_color` es `#f8fafc`, correspondientes a `--fin-color-primary` y `--fin-color-surface-subtle` en tema claro

### Requirement: Iconos PNG

La app SHALL incluir en `public/icons/` los PNG derivados de `public/favicon.svg`: `icon-192.png` (192x192), `icon-512.png` (512x512), `icon-maskable-512.png` (512x512 con `purpose` "maskable") y `apple-touch-icon.png` (180x180). Cada archivo MUST existir, ser PNG y tener las dimensiones declaradas.

#### Scenario: Cada icono existe con su tamaño

- **WHEN** se recorre `icons` del manifest y se leen las cabeceras PNG de los archivos
- **THEN** cada archivo existe en `public/`, es un PNG válido y su ancho y alto coinciden con el valor de `sizes`

#### Scenario: Icono maskable

- **WHEN** se inspecciona el manifest
- **THEN** hay un icono de 512x512 con `purpose` "maskable" cuyo archivo existe con ese tamaño

#### Scenario: Apple touch icon

- **WHEN** se inspecciona `index.html` y `public/icons/apple-touch-icon.png`
- **THEN** existe un `<link rel="apple-touch-icon" sizes="180x180">` hacia ese archivo, que es PNG de 180x180

### Requirement: Metadatos de instalación en el documento

El documento SHALL incluir `<link rel="manifest">`, `<link rel="apple-touch-icon">` y dos `<meta name="theme-color">` con `media` para `prefers-color-scheme` claro y oscuro, conservando el favicon y el script anti-flash; sus `href` SHALL resolver con la base del build.

#### Scenario: Enlaces y theme-color en el documento

- **GIVEN** la app servida en `/`
- **WHEN** se carga el documento
- **THEN** existen `<link rel="manifest" href="/manifest.webmanifest">`, `<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png">`, `<meta name="theme-color" media="(prefers-color-scheme: light)" content="#1d4ed8">` y `<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#60a5fa">`

#### Scenario: Build con subruta prefija los enlaces

- **GIVEN** un build con `VITE_BASE=/oc-cells-wallet/`
- **WHEN** se inspecciona `dist/index.html`
- **THEN** `link rel="manifest"` y `link rel="apple-touch-icon"` usan `/oc-cells-wallet/...` igual que el favicon actual, y el `content` de `theme-color` no se altera

### Requirement: Sin service worker propio

La app MUST NOT añadir un service worker propio, `vite-plugin-pwa` ni Workbox. `public/mockServiceWorker.js` de MSW SHALL seguir siendo el único service worker registrado en el ámbito de la app, usando la base de Vite, sin colisionar con otro en el mismo scope.

#### Scenario: Único service worker en el ámbito

- **GIVEN** el build de la app
- **WHEN** se revisan los service workers registrados y los archivos públicos
- **THEN** el único service worker de la app es `mockServiceWorker.js` de MSW, registrado con la ruta base de Vite

#### Scenario: Sin dependencias PWA

- **WHEN** se revisa `package.json` y `vite.config.js`
- **THEN** no hay `vite-plugin-pwa`, Workbox ni otro plugin que registre un service worker

### Requirement: Instalabilidad en Android e iOS

El demo SHALL ser instalable desde Chrome Android ("Install app") y añadible a la pantalla de inicio en iOS Safari ("Add to Home Screen"), tanto en local (`http://localhost`) como en GitHub Pages sobre HTTPS, sin depender de un service worker propio.

#### Scenario: Criterios de Chrome Android

- **GIVEN** el demo servido en HTTPS o en localhost
- **WHEN** se aplican los criterios oficiales de instalabilidad de Chrome
- **THEN** el manifest cumple `name`/`short_name`, iconos 192 y 512, `start_url`, `display` "standalone" y la app ofrece "Install app" sin requerir un service worker propio

#### Scenario: Sin errores de instalabilidad

- **GIVEN** el demo servido en localhost con el manifest enlazado
- **WHEN** se consulta `Page.getInstallabilityErrors` por Chrome DevTools Protocol
- **THEN** devuelve una lista vacía

#### Scenario: Añadir a la pantalla de inicio en iOS

- **GIVEN** Safari en iOS con el demo abierto
- **WHEN** la persona elige "Add to Home Screen"
- **THEN** el acceso directo usa el `apple-touch-icon` de 180 px y el nombre "Cells Wallet" del manifest
