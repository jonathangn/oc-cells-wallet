# Tasks

## 1. API simulada de autenticación (auth-api)

- [x] 1.1 Crear rama `feature/add-otp-login` desde `develop` (con `setup-open-cells-app` integrado), el fixture del usuario de demostración (documento `1000000001`, nombre y teléfono ficticios) y `src/mocks/handlers/auth.js` con `POST /api/v1/auth/otp/request` y validación del documento; verificar con pruebas unitarias (simulador en Node) de usuario de demostración con destino enmascarado y de "12ab" → 400 `invalid-document`
- [x] 1.2 Implementar `POST /api/v1/auth/otp/verify` (código `123456`, token opaco ficticio, `user`) y la respuesta sin enumeración para documentos desconocidos; verificar con pruebas unitarias de código correcto y de documento `9999999999` siempre `invalid-code`
- [x] 1.3 Implementar intentos y bloqueo (`invalid-code` con `attemptsLeft`, `too-many-attempts` con `retryAfterSeconds`, desafío bloqueado) y vencimiento (`code-expired`); verificar con pruebas unitarias de 1.º, 2.º y 3.er fallo, desafío bloqueado y vencido con reloj falso
- [x] 1.4 Implementar `POST /api/v1/auth/otp/resend` con espera (`resend-too-soon`), `POST /api/v1/auth/logout`, recursos protegidos con `401 unauthorized` y el escenario `fast-timers`; verificar con pruebas unitarias de reenvío temprano y permitido, token invalidado, solicitud sin token y el escenario `server-error` en 500
- [x] 1.5 Documentar en `README.md` el usuario y el código de demostración (ficticios) y las reglas de tiempo; verificar que la sección existe y coincide con los fixtures

## 2. Sesión y protección de rutas (user-session)

- [x] 2.1 Implementar `src/shared/session.js` (estado, `start`, `end(reason)`, restauración desde `sessionStorage` con respaldo en memoria, suscripción) y `registry.js` (`registerClearable`); verificar con pruebas unitarias de inicio, restauración tras recarga, almacenamiento bloqueado y de que no se persiste el código
- [x] 2.2 Implementar el vencimiento (temporizador acotado y comprobación de `expiresAt`) con reloj falso; verificar con pruebas unitarias de vencimiento mientras se navega, en pantalla y de limpieza al terminar
- [x] 2.3 Implementar `route-access.js` (`PUBLIC_ROUTES`, `isPrivateRoute`, validación de `redirect` como ruta interna contra los patrones de rutas privadas) y el interceptor en `startApp` con `viewLimit: 1`; verificar con pruebas unitarias de acceso sin sesión, con sesión a `login`, destino válido con y sin parámetros (`/accounts/abc`), destino externo y ruta desconocida
- [x] 2.4 Añadir `setAuthHooks` al `http-client` (token y manejador de 401) y cablearlos en `main.js` junto con la restauración de sesión previa a `startApp`; verificar con pruebas unitarias de que el encabezado de autorización se envía y de que un 401 termina la sesión
- [x] 2.5 Publicar `ch-session` desde `cw-app-header` y mostrar nombre y "Cerrar sesión" solo con sesión; verificar con pruebas unitarias de encabezado con y sin sesión, nombre accesible del botón y suscripción tardía
- [x] 2.6 Hacer privada la ruta `home` con saludo (`cw.session.greeting`) y estado de restauración; verificar con pruebas unitarias del saludo en `es` y `en`

## 3. Capa de datos y flujo (otp-login: lógica)

- [x] 3.1 Implementar `src/data/auth-manager.js` (`requestOtp`, `verifyOtp`, `resendOtp`, `logout`) con errores de dominio; verificar con pruebas unitarias contra el simulador de cada código de error
- [x] 3.2 Implementar `src/shared/countdown.js` por deadline y `src/shared/announcer.js` con la región `#cw-announcer` en `index.html`; verificar con pruebas unitarias de cuenta regresiva con reloj falso, fin de cuenta y anuncios solo al inicio y al final
- [x] 3.3 Implementar `login-flow.js` (fases documento, solicitando, código, verificando, bloqueado, vencido, error; guarda contra envíos duplicados); verificar con pruebas unitarias de transiciones, 3 fallos → bloqueo, vencimiento → reenvío, reintento tras error de red y envío único al pegar el código

## 4. Página de login (otp-login: interfaz)

- [x] 4.1 Crear la ruta pública `login` y la página `login-page.js` con la fase de documento (`fin-input`, validación de 10 dígitos, `fin-button` con carga, Enter para enviar, foco en el error); verificar con pruebas unitarias de documento válido, inválido sin llamada a la API y envío con Enter
- [x] 4.2 Implementar la fase de código (destino enmascarado, `fin-otp-input` de 6 dígitos con foco, verificación al completar, "Cambiar documento"); verificar con pruebas unitarias con `fin-otp-input` simulado de cambio de fase, volver al documento y verificación automática
- [x] 4.3 Implementar errores del código (incorrecto con intentos restantes y `clear()`, bloqueo con tiempo restante, vencido con "Enviar un código nuevo"); verificar con pruebas unitarias de cada estado y de que el error se anuncia
- [x] 4.4 Implementar el reenvío con espera y cuenta regresiva accesible; verificar con pruebas unitarias de botón deshabilitado, habilitación al terminar, desafío nuevo y anuncios espaciados
- [x] 4.5 Implementar errores de red y servidor con `fin-alert` y reintento conservando los datos, y el aviso de demostración controlado por `appConfig.demoMode`; verificar con pruebas unitarias con `?mock=server-error` simulado y con el aviso activado y desactivado
- [x] 4.6 Aplicar el redirect tras el login (destino válido o `home`) y el aviso de sesión vencida (`cw.session.expired`); verificar con pruebas unitarias de destino conservado, destino externo y aviso en `es` y `en`

## 5. Textos, estilos y accesibilidad

- [x] 5.1 Añadir las claves `cw.login.*` y `cw.session.*` en `es.json` y `en.json`; verificar con la prueba de paridad de claves en verde y una prueba de render de `login` en inglés
- [x] 5.2 Estilos con Sass y tokens (layout de una columna, 320 px sin desplazamiento horizontal, foco visible, ambos temas); verificar con la prueba E2E de ancho móvil (grupo 6) y contraste en tema claro y oscuro

## 6. Escenarios BDD (Cypress)

- [x] 6.1 Escribir `login.feature` con los escenarios de acceso correcto y de código incorrecto con sus steps, usando `?mock=fast-timers` donde convenga; verificar que ambos pasan en `pnpm run e2e`
- [x] 6.2 Añadir los escenarios de bloqueo tras tres fallos y de código vencido con reenvío; verificar que pasan y que no dependen de esperas fijas
- [x] 6.3 Añadir los escenarios de ruta protegida con regreso, cierre de sesión (incluido el botón atrás y `#app-content` sin contenido privado) y de acceso solo con teclado; verificar que pasan
- [x] 6.4 Añadir verificación axe sobre ambas fases de `login` en tema claro y oscuro, en español e inglés; verificar que no hay violaciones serias o críticas

## 7. Integración

- [x] 7.1 Actualizar `README.md` (flujo de login, sesión, interceptor, escenarios `fast-timers`, cómo correr los `.feature`); verificar siguiendo el README en un checkout limpio
- [ ] 7.2 Verificación manual con un lector de pantalla (VoiceOver o NVDA) y en móvil del flujo de login completo, incluido el autocompletado del código; registrar el resultado en el PR y verificar que no queda ningún caso abierto o que se documenta como limitación
  - **Limitación conocida (no verificable en este entorno):** la revisión manual con lector de pantalla y en dispositivo móvil, incluido el autocompletado del SMS, requiere hardware y un lector real. Queda documentada en el PR y sin marcar hasta que se haga.
- [x] 7.3 Verificación final: ejecutar `pnpm run lint`, `pnpm run format:check`, `pnpm test`, `pnpm run build` y `pnpm run e2e`; verificar que todo termina en verde localmente y en GitHub Actions

## Estado al archivar (2026-12-02)

- Integrado en `develop` con el PR jonathangn/oc-cells-wallet#2 (`385cecf`). El CI de GitHub Actions pasó en el último commit del PR (ejecución 46926897812: lint, formato, pruebas unitarias, build y E2E).
- Verificación local sobre `develop` en verde: `pnpm run lint`, `pnpm run format:check`, `pnpm test` (138 pruebas en 26 archivos), `pnpm run build`, `pnpm run e2e` (31 escenarios, 22 de ellos en `login.feature`) y `openspec validate --strict`.
- El anuncio del bloqueo con rol de alerta (decisión 12) llegó después del merge del PR #2 y entró con el PR jonathangn/oc-cells-wallet#3 (`7a78e1c`). Ese PR se integró sin ejecución de CI por una caída de GitHub Actions; la verificación local estaba en verde.
- El fallo intermitente de axe (`color-contrast` al cambiar de tema) se mitigó congelando las transiciones antes de la auditoría; el paso imprime la regla, el nodo y el resumen si vuelve a fallar.
- 7.2 sigue pendiente como limitación conocida: falta la revisión manual con lector de pantalla y en móvil real, incluido si el lector detecta el cambio de rol de la región `#cw-announcer`.

## Workflow follow-up

- Resumir lo entregado y las pruebas que lo cubren antes de archivar el cambio.
- Archivar `setup-open-cells-app` antes que este cambio.
