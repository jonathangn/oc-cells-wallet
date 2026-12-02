# Design

## Context

Se apoya en `setup-open-cells-app` (rutas por hash, `CwPage`, `http-client`, data managers, MSW con escenarios, i18n, tema, canal `ch-preferences`, Cypress con Gherkin) y en fin-elements (`fin-otp-input`, `fin-input`, `fin-button`, `fin-alert`). La documentación de Open Cells define el interceptor como una función en `startApp` que recibe `navigation` y `ctx` y devuelve `{ intercept, redirect }`; las navegaciones canceladas se publican en `__oc_intercepted_navigation`. Motivación y alcance: ver `proposal.md`; requisitos: ver `specs/`.

## Goals / Non-Goals

**Goals:**
- Un login con OTP que se comporte como el de un banco: errores claros, bloqueo, reenvío, vencimiento y accesibilidad por teclado.
- Una sesión que no filtre datos privados al DOM ni a otros almacenamientos tras salir.

**Non-Goals:**
- Seguridad real (la simulación documenta, no protege) y gestión de usuarios.

## Decisions

**Estructura**
```
src/pages/login/login-page.js          # presentación, foco, anuncios
src/pages/login/login-flow.js          # lógica pura de fases y reglas (sin DOM)
src/shared/session.js                  # estado, restauración, vencimiento, fin de sesión
src/shared/announcer.js                # región aria-live global
src/shared/countdown.js                # cuenta regresiva basada en deadline
src/shared/route-access.js             # rutas públicas/privadas y validación de redirect
src/data/auth-manager.js, registry.js  # llamadas de autenticación y limpieza de datos
src/mocks/handlers/auth.js, fixtures/users.js
cypress/e2e/features/login.feature
```

1. **Responsabilidades.** Página: presentación, foco y anuncios. `login-flow.js`: máquina de estados (documento → solicitando → esperando código → verificando → bloqueado/vencido/error) que usa `auth-manager`. `auth-manager`: llamadas HTTP y traducción a objetos de dominio. `session.js`: única fuente de verdad del estado de sesión. Canal `ch-session`: difusión del estado a páginas y encabezado.
2. **El interceptor lee `session.js` directamente.** La documentación propone alimentar el contexto con `updateInterceptorContext` desde un controller, pero un controller necesita un elemento anfitrión y la primera navegación puede ocurrir antes de que exista. Para evitar esa carrera, el interceptor consulta el módulo de sesión de forma síncrona; el canal `ch-session` se usa para la interfaz. `main.js` restaura la sesión antes de `startApp`. Desviación justificada de la práctica de la documentación.
3. **Publicación en canales desde el encabezado.** `cw-app-header` ya está siempre presente: su `ElementController` publica `ch-preferences` (setup) y `ch-session` (este cambio) reflejando los cambios del módulo de sesión. Alternativa: un elemento sin interfaz dedicado; se descarta para no añadir otro elemento.
4. **Rutas privadas por lista.** `route-access.js` define `PUBLIC_ROUTES = ['login', 'not-found']`; el interceptor trata como privado todo lo demás, así una ruta nueva nace protegida. El parámetro `redirect` es una ruta interna (empieza con `/`, sin esquema ni host) con sus parámetros y se valida comparándola con los patrones de las rutas privadas registradas (no se aceptan URLs), lo que evita redirecciones abiertas y permite volver a páginas con parámetros como `/accounts/:accountId`.
5. **Páginas privadas fuera del DOM.** `startApp` acepta `viewLimit`, que limita las páginas presentes en el DOM; con `viewLimit: 1` solo permanece la página actual, así que al pasar a `login` la página privada se retira. Se verifica con una prueba E2E de que `#app-content` no contiene contenido privado tras cerrar sesión. Plan B si la semántica difiere de lo documentado: retirar explícitamente los nodos de páginas privadas desde el módulo de sesión al terminar la sesión.
6. **Sesión por pestaña.** Se guarda `{ user, expiresAt, accessToken }` en `sessionStorage` (clave `cw:session`) vía `storage.js` con respaldo en memoria. El token es una cadena opaca ficticia que emite el simulador. El código OTP y el documento solo viven en el estado del componente. Alternativa descartada: `localStorage` (persistiría tras cerrar el navegador, lo que un banco no hace).
7. **Vencimiento.** `expiresAt = now + expiresInSeconds`; un `setTimeout` (acotado al máximo permitido por el navegador) termina la sesión, y el interceptor y el cliente HTTP comprueban `expiresAt` en cada navegación y solicitud. Al vencer: `session.end('expired')`, redirección a `login` con el aviso. Alternativa: detectar inactividad del usuario; fuera de alcance.
8. **Token en las solicitudes.** `http-client` recibe un proveedor de token y un manejador de 401 (`setAuthHooks`) inyectados desde `main.js`, para no importar `session.js` desde la capa de datos y evitar dependencias circulares. Un 401 `unauthorized` termina la sesión con motivo `expired`.
9. **Cierre de sesión local primero.** `session.end(reason)` limpia el estado, el almacenamiento, los datos de todos los data managers registrados en `registry.js` (`registerClearable`) y publica el estado; la llamada `POST /auth/logout` es un esfuerzo adicional cuyo fallo se ignora. La limpieza no depende del canal para que sea inmediata.
10. **`login-flow.js` puro y probado sin DOM.** Recibe `authManager`, un reloj y callbacks; no conoce Lit. Alternativa: lógica dentro de la página, descartada porque las reglas (intentos, vencimiento, bloqueo, reenvío) son numerosas y conviene cubrirlas con pruebas unitarias rápidas.
11. **Cuenta regresiva por deadline.** `countdown.js` calcula el tiempo restante con `Date.now()` contra un instante final y un intervalo de 1 s, de modo que el desfase por pestañas en segundo plano no acumule error. Los anuncios a lectores de pantalla pasan por `announcer.js` solo en el inicio y el fin.
12. **Anuncios con una región global** en `index.html` (`#cw-announcer`, `aria-live="polite"`) y `announce(message, { politeness })`. El encabezado de `setup-open-cells-app` conserva su región para las preferencias; las páginas usan la global. Los avisos de fase y de cuenta regresiva son `polite`; los errores que la spec exige "con rol de alerta" (documento inválido, código incorrecto, bloqueo y error de red o servidor) pasan a `role="alert"` y `aria-live="assertive"`, y el siguiente anuncio vuelve a `polite`. Alternativa descartada: una segunda región fija, que duplicaría los anuncios al alternar entre ambas.
13. **Simulador sin enumeración.** Para documentos inexistentes se emite igualmente un desafío con una marca interna `decoy`; verificar siempre devuelve `invalid-code`. Reglas de tiempo en el escenario activo; se añade el escenario `fast-timers` (vencimiento 3 s, espera de reenvío 2 s, bloqueo 3 s, sesión 5 s) para pruebas E2E rápidas sin relojes falsos.
14. **Código de demostración.** `123456` fijo y documentado; el aviso de la página se controla con `appConfig.demoMode` (activo por defecto en este portafolio, desactivable por variable de entorno).
15. **Pruebas.** `login-flow` y `session` con Vitest y relojes falsos; la página con una versión mínima simulada de `fin-otp-input` en happy-dom, porque el componente real depende del navegador (selección, puntero); la interacción real con `fin-otp-input` se valida en Cypress.
16. **Gherkin.** `login.feature` con los siete escenarios de flujo del requisito de cobertura (acceso correcto, código incorrecto, bloqueo, vencimiento con reenvío, ruta protegida con regreso, cierre de sesión, teclado) y, además, apertura, reenvío disponible, sesión vencida, recarga y login con sesión, errores de servidor, axe en las dos fases y cuatro combinaciones de tema e idioma, y 320 px: 22 escenarios en total. Steps reutilizables en `cypress/support/step_definitions/`.

## Risks / Trade-offs

- [La semántica de `viewLimit` y del interceptor (redirección con parámetros en URL por hash) puede diferir de lo documentado] → Pruebas E2E que la verifican desde el primer día y el plan B de la decisión 5; aislar el interceptor en un archivo.
- [Sin un `ElementController` anfitrión al arrancar, `ch-session` puede publicarse tarde] → El interceptor no depende del canal; el canal retiene el último valor y las suscripciones tardías lo reciben.
- [El flujo depende de `fin-otp-input` real, no del simulado en unitarias] → Escenarios E2E con el componente real y verificación manual del autocompletado de SMS (de `add-flow-components`).
- [Temporizadores en pestañas en segundo plano pueden retrasarse] → Cuenta regresiva por deadline y comprobación de `expiresAt` en cada navegación.
- [Un portafolio con "seguridad" simulada puede dar una imagen falsa de protección] → README y aviso en `login` explican que es una demostración con datos ficticios.

## Migration Plan

Sin migración de datos. Rollback: revertir el merge de `feature/add-otp-login`; `home` vuelve a ser pública porque su requisito de privacidad vive solo en este cambio. Las claves i18n y las rutas listadas en las specs se consideran contrato para `add-accounts-dashboard` y `add-transfer-flow`.

## Open Questions

- Nombre ficticio del usuario de demostración y textos exactos de los mensajes: se fijan al implementar sin afectar specs ni tareas.
- **TODO (`add-accounts-dashboard`):** el escenario "Destino con parámetros" (`#!/accounts/abc`) se cumple por unidad con un patrón de ruta de prueba en `route-access.test.js` e `interceptor.test.js`, pero la ruta `account-detail` todavía no existe, así que en la app una navegación a `/accounts/abc` cae en `home`. Al añadir esa ruta, el escenario debe pasar a E2E contra la ruta real. No se inventa aquí una ruta fuera del alcance de este cambio.
