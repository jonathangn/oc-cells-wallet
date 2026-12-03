# Tasks

## 1. API simulada y data managers (accounts-api)

- [x] 1.1 Crear rama `feature/add-accounts-dashboard` desde `develop` (con `add-otp-login` integrado) y los fixtures de cuentas (ahorros, corriente y tarjeta de crédito, todas en COP, números ficticios) en `src/mocks/fixtures/accounts.js`; verificar con pruebas unitarias de forma y de que ningún número es válido para una entidad real (prefijo ficticio documentado)
- [x] 1.2 Crear fixtures de movimientos relativos al día actual (reloj inyectable; ingresos, egresos, pendiente y fallido; categorías y referencias ficticias) en `src/mocks/fixtures/transactions.js`; verificar con pruebas unitarias de que aparecen "hoy" y "ayer" con reloj fijo y de la variedad de casos
- [x] 1.3 Implementar los handlers `GET /api/v1/accounts`, `GET /api/v1/accounts/:id` (con `not-found`) y `GET /api/v1/accounts/:id/transactions` (orden, `limit` por defecto 20 y máximo 50), todos protegidos con 401; verificar con pruebas unitarias en el simulador de Node de cada endpoint, límite excesivo y solicitud sin token
- [x] 1.4 Aplicar los escenarios a las cuentas (`server-error` → 500, `empty` → lista vacía, `slow` → latencia); verificar con pruebas unitarias de cada escenario
- [x] 1.5 Implementar `accounts-manager` y `transactions-manager` (objetos de dominio normalizados, `DataError`, `AbortSignal`, caché en memoria, `invalidate()` y registro de limpieza); verificar con pruebas unitarias de normalización, caché, invalidación, limpieza al terminar la sesión y cancelación sin error visible

## 2. Rutas y canales

- [x] 2.1 Añadir la ruta privada `account-detail` (`/accounts/:accountId`) a `routes.js` y verificar que el interceptor la protege y conserva `redirect` con parámetros; verificar con pruebas unitarias de la definición de rutas y de acceso sin sesión
- [x] 2.2 Definir el canal `ch-selected-account` (`{ accountId }`) con su propiedad enlazada y la restauración con respaldo a la primera cuenta; verificar con pruebas unitarias de restauración, identificador inexistente y suscripción tardía

## 3. Dashboard (accounts-dashboard)

- [x] 3.1 Reemplazar el contenido de `home-page.js` por el dashboard base (h1 "Mis cuentas", saludo, secciones con encabezados, pie con versión) y la carga de cuentas con sus estados de carga (3 tarjetas `loading` y `role="status"`), vacío y error con reintento; verificar con pruebas unitarias de cada estado y del saludo en `es` y `en`
- [x] 3.2 Renderizar las `fin-account-card` con datos protegidos por defecto y la selección con exclusividad en la página (preselección, cambio, reactivar la seleccionada); verificar con pruebas unitarias de selección y de que el DOM no contiene saldos ni números completos
- [x] 3.3 Cargar y mostrar los 5 movimientos recientes de la cuenta seleccionada con `fin-transaction-list`, "última solicitud gana", cancelación en `onPageLeave` y el enlace real "Ver todos los movimientos"; verificar con pruebas unitarias de cambio rápido de cuenta, cancelación y enlace
- [x] 3.4 Gestionar el error parcial de movimientos (`fin-retry` solo de movimientos), el anuncio del cambio de cuenta con `announcer` y la nueva solicitud al volver a entrar; verificar con pruebas unitarias de fallo parcial, anuncio y recarga tras `invalidate()`
- [x] 3.5 Estilos con Sass y tokens (una columna en móvil, cuadrícula desde 720 px, orden de foco, 320 px sin desplazamiento); verificar con la prueba E2E de ancho móvil y contraste en ambos temas (grupo 7)

## 4. Detalle del movimiento (transaction-detail)

- [x] 4.1 Implementar `cw-transaction-detail` con `<dialog>` nativo, `open(transaction)`, título con `aria-labelledby` y botón de cerrar; verificar con pruebas unitarias de apertura modal, nombre accesible y botón
- [x] 4.2 Mostrar el contenido (monto con signo, tipo, fecha y hora largas, estado, categoría traducida con respaldo, referencia) sin número de cuenta completo; verificar con pruebas unitarias de un egreso completado en `es`, un ingreso en `en` y una categoría desconocida
- [x] 4.3 Implementar el cierre con Escape, clic fuera y botón, el evento `cw-transaction-detail-close` y la restauración del foco; verificar con pruebas unitarias de cada forma de cierre y del evento (la trampa de foco y la restauración sobre Shadow DOM se verifican en E2E)
- [x] 4.4 Conectar el diálogo al dashboard mediante `fin-transaction-select`; verificar con una prueba unitaria de que activar un movimiento abre el detalle correcto
- [x] 4.5 Estilos con tokens, ancho completo con margen en móvil y tema oscuro; verificar con prueba de contraste en ambos temas

## 5. Detalle de cuenta (account-detail)

- [x] 5.1 Implementar `account-detail-page.js` con `params.accountId`, tarjeta no seleccionable, lista de hasta 50 movimientos, enlace "Volver a mis cuentas", título del documento con el nombre de la cuenta y publicación en `ch-selected-account`; verificar con pruebas unitarias de contenido, título y canal
- [x] 5.2 Implementar los estados (carga, vacío, error con reintento, `not-found`), la cancelación al salir y el cambio de `accountId` sin salir de la ruta; verificar con pruebas unitarias de cada estado y de cambio de parámetro descartando respuestas viejas
- [x] 5.3 Conectar el diálogo de detalle de movimiento en esta página; verificar con una prueba unitaria de apertura desde la lista

## 6. Textos

- [x] 6.1 Añadir las claves `cw.accounts.*`, `cw.account-detail.*`, `cw.transaction-detail.*` y `cw.category.*` en `es.json` y `en.json`; verificar con la prueba de paridad de claves en verde y una prueba de render del dashboard en inglés

## 7. Escenarios BDD (Cypress)

- [x] 7.1 Escribir `accounts.feature` con los escenarios de "ver mis cuentas con saldo oculto" y "revelar el saldo de una cuenta" con sus steps (login como paso de fondo reutilizable); verificar que pasan en `pnpm run e2e`
- [x] 7.2 Añadir los escenarios de selección de cuenta (movimientos de la cuenta elegida y anuncio) y de abrir y cerrar el detalle de un movimiento con teclado devolviendo el foco; verificar que pasan
- [x] 7.3 Añadir los escenarios de estado de carga (`?mock=slow`), vacío (`?mock=empty`), error con reintento (`?mock=server-error`) y de detalle de cuenta por enlace directo, con cuenta inexistente; verificar que pasan
- [x] 7.4 Añadir verificación axe del dashboard, del detalle y del diálogo en tema claro y oscuro, en español e inglés, y la comprobación de 320 px sin desplazamiento horizontal; verificar que no hay violaciones serias o críticas

## 8. Integración

- [x] 8.1 Actualizar `README.md` (dashboard, rutas, canal `ch-selected-account`, escenarios de simulación de cuentas); verificar siguiendo el README en un checkout limpio
- [ ] 8.2 Verificación manual con un lector de pantalla (VoiceOver o NVDA) de tarjetas, selección de cuenta, lista de movimientos y diálogo, y en móvil; registrar el resultado en el PR y verificar que no queda ningún caso abierto o que se documenta como limitación
- [x] 8.3 Verificación final: ejecutar `pnpm run lint`, `pnpm run format:check`, `pnpm test`, `pnpm run build` y `pnpm run e2e`; verificar que todo termina en verde localmente y en GitHub Actions

## Known limitations

Notas, no tareas: no deben contarse como trabajo pendiente. La única tarea abierta es la 8.2.

- 8.2, revisión manual: en este entorno no hay lector de pantalla (VoiceOver o NVDA) ni un
  teléfono real, así que la revisión de las tarjetas, la selección, la lista de movimientos y
  el diálogo queda abierta como limitación conocida. Todo lo automatizable —unitarias, E2E,
  axe en ambos temas y 320 px— sí se ejecuta.

## Estado al archivar (2026-12-03)

- Integrado en `develop` con el PR jonathangn/oc-cells-wallet#4 (`9186c0b`). El CI pasó en el último commit del PR (ejecución 46980893200).
- Verificación local sobre `develop` (`14fc795`) en verde: `pnpm run lint`, `pnpm run format:check`, `pnpm test` (317 pruebas en 37 archivos), `pnpm run build`, `pnpm run e2e` (71 escenarios) y `openspec validate --all --strict`.
- La verificación previa al archivo encontró que la auditoría axe no congelaba las transiciones dentro de los shadow roots (fallaba con el sistema en tema oscuro) y faltaban escenarios. Se corrigió con el PR jonathangn/oc-cells-wallet#6 (`14fc795`, CI en verde en la ejecución 47200727474): congelación en todos los shadow roots, también los que se renderizan después, tema inicial fijo en `visit()` y escenarios que arrancan en oscuro y cambian a claro.
- `accounts.feature` tiene 18 escenarios, entre ellos uno de dashboard que arranca en oscuro y cambia a claro.
- 8.2 sigue pendiente como limitación conocida: falta la revisión manual con lector de pantalla y en móvil real.

## Workflow follow-up

- Resumir lo entregado y las pruebas que lo cubren antes de archivar el cambio.
- Archivar `setup-open-cells-app` y `add-otp-login` antes que este cambio.
