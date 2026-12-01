## Why

Una app bancaria empieza con acceso seguro: el login con OTP es el primer flujo crítico del wallet, el que más se parece a lo que un equipo Cells construye y el que mejor demuestra el interceptor de rutas de Open Cells, la gestión de sesión y los escenarios BDD. Además estrena `fin-otp-input` en un flujo real.

## What Changes

- Página `login` (`/login`) en dos fases: documento del usuario y código OTP, con estados de carga, error, código vencido, reenvío con espera y bloqueo temporal.
- Sesión de usuario: estado de sesión, persistencia por pestaña, canal `ch-session`, vencimiento y cierre de sesión que limpia datos en memoria.
- Protección de rutas con el interceptor de Open Cells: las páginas privadas redirigen a `login` y, tras entrar, la persona vuelve a donde iba (con redirección validada).
- Encabezado con nombre de la persona y botón de cerrar sesión cuando hay sesión.
- API simulada de autenticación (solicitar código, verificar, reenviar, cerrar sesión) con reglas realistas: intentos, vencimiento, espera de reenvío y sin enumeración de usuarios.
- La página `home` pasa a ser privada y muestra un saludo con el nombre (se sustituye por el dashboard en `add-accounts-dashboard`).
- Escenarios BDD (`.feature`) del flujo de login y de la protección de rutas, con accesibilidad por teclado.

## Capabilities

### New Capabilities
- `otp-login`: página de login en dos fases con OTP, errores, reenvío y bloqueo.
- `user-session`: sesión, protección de rutas con interceptor, vencimiento, cierre de sesión y controles del encabezado.
- `auth-api`: contrato y reglas de la API simulada de autenticación.

### Modified Capabilities
<!-- Ninguna: las specs de `setup-open-cells-app` aún no están archivadas; este cambio solo extiende su infraestructura. -->

## Impact

- Código nuevo: `src/pages/login/`, `src/shared/session.js`, `src/data/auth-manager.js`, `src/mocks/handlers/auth.js`, fixtures de usuario ficticio, claves `cw.login.*` y `cw.session.*` en `es.json` y `en.json`, y `cypress/e2e/features/login.feature`.
- Modifica: `src/main.js` (interceptor y restauración de sesión), `src/router/routes.js` (ruta `login` pública y `home` privada), `cw-app-header` y la página `home`.
- Sin dependencias de runtime nuevas.
- Depende de `setup-open-cells-app` y de `fin-otp-input`, `fin-input`, `fin-button` y `fin-alert` de fin-elements (`add-foundation` y `add-flow-components`).
- Requisitos de la oferta cubiertos: Cells (interceptor, controllers, canales), Web Components, testing unitario y E2E, BDD, accesibilidad.

## Fuera de alcance

- Autenticación real, tokens firmados, MFA adicional, biometría o recuperación de acceso.
- Registro de usuarios, cambio de documento o de teléfono y cualquier gestión de perfil.
- Detección de inactividad por eventos del usuario (solo vencimiento absoluto de la sesión).
- Protecciones contra fuerza bruta reales: el bloqueo es una simulación del comportamiento.
- Persistencia de la sesión entre pestañas o tras cerrar el navegador.
