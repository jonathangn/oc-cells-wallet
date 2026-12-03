# Tasks

## 1. API simulada (transfers-api)

- [x] 1.1 Fixtures de beneficiarios ficticios (incluido uno bloqueado) y handler `GET /api/v1/beneficiaries` protegido; verificar con pruebas unitarias en el simulador de Node del listado, del beneficiario bloqueado y de 401 sin token. Nota: la rama se creó desde `feature/add-accounts-dashboard`, no desde `develop`, porque el dashboard aún no estaba fusionado; ambas ramas están ya en `develop`, así que el requisito se cumple.
- [x] 1.2 Implementar `POST /api/v1/transfers` con las reglas de negocio (`insufficient-funds`, `limit-exceeded` con `limit`, `invalid-amount`, `same-account`, `invalid-source`, `invalid-destination`); verificar con pruebas unitarias de cada código de error y de que `insufficient-funds` no revela el saldo
- [x] 1.3 Implementar la idempotencia (`Idempotency-Key`: misma clave y cuerpo → misma respuesta; cuerpo distinto → 409 `idempotency-conflict`; sin clave → 400); verificar con pruebas unitarias de reintento, conflicto y ausencia de clave
- [x] 1.4 Aplicar el efecto sobre saldos y movimientos en memoria (egreso en el origen, ingreso si el destino es propio, categoría `transfer`); verificar con pruebas unitarias de que `GET /accounts` y `GET /accounts/:id/transactions` reflejan la transferencia y de que `resetMockState()` la deshace
- [x] 1.5 Añadir los escenarios `transfer-lost-response`, `server-error` y `slow` a las transferencias; verificar con pruebas unitarias de que la primera solicitud falla por red pero se procesa, y de que el reintento con la misma clave devuelve el mismo resultado sin duplicar
- [x] 1.6 Implementar `beneficiaries-manager` y `transfers-manager` (objetos de dominio, `DataError` con `code` de negocio, clave de idempotencia, invalidación de cachés de cuentas y movimientos) y cabeceras personalizadas en `http-client`; verificar con pruebas unitarias de normalización, cabecera enviada e invalidación tras éxito

## 2. Guarda de salida y diálogo (leave-confirmation)

- [x] 2.1 Implementar `src/shared/leave-guard.js` (`setLeaveGuard`, `clearLeaveGuard`, `release`, `check`) y el aviso `beforeunload` activo solo con guarda; verificar con pruebas unitarias de guarda activa, sin datos, liberada y registro y retiro de `beforeunload`
- [x] 2.2 Integrar las guardas en el interceptor de `main.js` con la sesión como prioridad sobre ellas; verificar con pruebas unitarias de navegación cancelada con datos, permitida sin datos, y salida permitida y guarda descartada con la sesión terminada
- [x] 2.3 Implementar `cw-confirm-dialog` con `<dialog>` nativo, foco inicial en "Seguir aquí", Escape como seguir, evento de resultado y textos `cw.leave-confirm.*` en `es` y `en`; verificar con pruebas unitarias de apertura, foco inicial, cada acción y nombre accesible
- [x] 2.4 Implementar la reacción a `__oc_intercepted_navigation` como utilidad reutilizable (abrir el diálogo, liberar la guarda y navegar al destino original, o restaurar la URL si se sigue); verificar con pruebas unitarias de salir, seguir y restauración de la URL

## 3. Lógica del flujo (transfer-flow)

- [x] 3.1 Implementar `transfer-flow.js` con los estados y las transiciones de los pasos 1 a 3, el estado `done` y el reinicio; verificar con pruebas unitarias de avanzar, volver conservando datos y la imposibilidad de saltar adelante
- [x] 3.2 Implementar las validaciones del paso 1 (origen, monto mínimo, saldo insuficiente sin cifras) y del paso 2 (destino requerido, concepto de 40 caracteres) con el primer campo inválido; verificar con pruebas unitarias de cada regla
- [x] 3.3 Implementar el envío (clave de idempotencia por intento, reutilización en reintentos y regeneración al cambiar datos, guarda contra doble envío) y el mapeo de errores de negocio a pasos (`insufficient-funds` y `limit-exceeded` → paso 1; `invalid-destination` y `same-account` → paso 2; red y servidor → paso 3); verificar con pruebas unitarias de doble activación, reintento con la misma clave, clave nueva tras editar y cada mapeo
- [x] 3.4 Registrar y liberar la guarda de salida según haya datos sin enviar y al completar o reiniciar; verificar con pruebas unitarias de los cuatro caminos (seguir, salir, completar, sesión terminada)

## 4. Página de transferencia (interfaz)

- [x] 4.1 Crear la ruta privada `transfer` y `transfer-page.js` con el `h1`, el `fin-stepper`, la carga de cuentas y beneficiarios con sus estados de carga, error con reintento y sin cuentas elegibles; verificar con pruebas unitarias de cada estado y del título del documento
- [x] 4.2 Implementar el paso 1 (`fin-select` de origen con cuentas elegibles y número enmascarado, `fin-amount-input` en COP, preselección desde `ch-selected-account`, foco en el primer error); verificar con pruebas unitarias de opciones sin saldos, preselección válida e inválida y de errores con foco
- [x] 4.3 Implementar el paso 2 (`fin-select` con `optgroup` "Mis cuentas" sin el origen y "Beneficiarios", concepto con `fin-input`, botones "Atrás" y "Continuar"); verificar con pruebas unitarias de opciones, destino requerido y límite del concepto
- [x] 4.4 Implementar el paso 3 (resumen enmascarado sin saldos, "Atrás" y "Confirmar transferencia" con `loading`) y los errores de red y servidor con `fin-alert` y reintento; verificar con pruebas unitarias del resumen, del botón en carga y del error con reintento
- [x] 4.5 Implementar el resultado (alerta de éxito, comprobante, acciones, foco en el título, anuncio con `announcer` e invalidación de cachés) y "Hacer otra transferencia"; verificar con pruebas unitarias del comprobante, del foco y del reinicio
- [x] 4.6 Gestionar el foco y los anuncios al cambiar de paso y conectar el stepper (`fin-step-select` solo hacia pasos completados); verificar con pruebas unitarias de foco en el encabezado y de que no se salta adelante
- [x] 4.7 Mostrar `cw-confirm-dialog` al interceptarse una salida con datos y conectar la guarda; verificar con pruebas unitarias de salir y seguir con datos escritos
- [x] 4.8 Añadir el enlace "Hacer una transferencia" al dashboard y al detalle de cuenta; verificar con pruebas unitarias de ambos enlaces y de la preselección del origen

## 5. Textos y estilos

- [x] 5.1 Añadir las claves `cw.transfer.*` en `es.json` y `en.json` (títulos, etiquetas, errores, comprobante, anuncios); verificar con la prueba de paridad en verde y una prueba de render del flujo en inglés
- [x] 5.2 Estilos con Sass y tokens (una columna, resumen compacto del stepper en móvil, comprobante legible, sin desplazamiento horizontal en 320 px, foco visible, ambos temas); verificar con las pruebas E2E de ancho móvil y contraste (grupo 6)

## 6. Escenarios BDD (Cypress)

- [x] 6.1 Escribir `transfer.feature` con los escenarios de transferencia exitosa a un beneficiario con reflejo en el dashboard (saldo y primer movimiento) y de validaciones del paso 1 (monto vacío, saldo insuficiente, origen vacío) con sus steps; verificar que pasan en `pnpm run e2e`
- [x] 6.2 Añadir los escenarios de volver conservando datos, límite por transferencia y beneficiario bloqueado con regreso al paso 2; verificar que pasan
- [x] 6.3 Añadir los escenarios de doble clic con una sola transferencia y de reintento tras respuesta perdida (`?mock=transfer-lost-response`) sin duplicado; verificar que pasan y que comprueban un único movimiento
- [x] 6.4 Añadir los escenarios de salida confirmada y cancelada, y los del botón atrás con y sin datos pendientes; verificar que pasan y decidir con ellos si el parche de `history.replaceState` es necesario (no lo es: el hash no cambia y el parche se retiró; ver decisión 9)
- [x] 6.5 Añadir el escenario de recorrido solo con teclado y las verificaciones axe de cada paso, del resultado y del diálogo en tema claro y oscuro, en español e inglés, y 320 px sin desplazamiento horizontal; verificar que pasan sin violaciones serias o críticas

## 7. Integración

- [x] 7.1 Actualizar `README.md` (flujo de transferencia, beneficiarios y reglas de demostración, escenarios de simulación, guarda de salida); verificar siguiendo el README en un checkout limpio
- [ ] 7.2 Verificación manual con un lector de pantalla (VoiceOver o NVDA) y en móvil del flujo completo, incluidos el stepper, los errores, el diálogo de salida y el comprobante; registrar el resultado en el PR y verificar que no queda ningún caso abierto o que se documenta como limitación
- [x] 7.3 Verificación final: ejecutar `pnpm run lint`, `pnpm run format:check`, `pnpm test`, `pnpm run build` y `pnpm run e2e`; verificar que todo termina en verde localmente y en GitHub Actions

## Known limitations

Notas, no tareas: no deben contarse como trabajo pendiente. La única tarea abierta es la 7.2.

- 7.2, revisión manual: en este entorno no hay lector de pantalla (VoiceOver o NVDA) ni un
  teléfono real, así que la revisión del flujo completo, el stepper, los errores, el diálogo
  de salida y el comprobante queda abierta como limitación conocida. Todo lo automatizable
  —unitarias, E2E, axe en ambos temas, inglés y 320 px— sí se ejecuta.
- La 1.1 se marcó con una nota en lugar de moverse: la rama partió de la del dashboard
  porque aún no estaba fusionada, y el trabajo en sí (beneficiarios, el bloqueado, 401 sin
  token) está implementado y probado. Ambas ramas están ya en `develop`.

## Estado al archivar (2026-12-03)

- Integrado en `develop` con el PR jonathangn/oc-cells-wallet#5 (`90d8ade`). El CI pasó en el último commit del PR (ejecución 46981594137).
- Verificación local sobre `develop` (`14fc795`) en verde: `pnpm run lint`, `pnpm run format:check`, `pnpm test` (317 pruebas en 37 archivos), `pnpm run build`, `pnpm run e2e` (71 escenarios) y `openspec validate --all --strict`.
- La verificación previa al archivo encontró que la auditoría axe no congelaba las transiciones dentro de los shadow roots (fallaba con el sistema en tema oscuro) y faltaban escenarios. Se corrigió con el PR jonathangn/oc-cells-wallet#6 (`14fc795`, CI en verde en la ejecución 47200727474): congelación en todos los shadow roots, también los que se renderizan después, tema inicial fijo en `visit()` y escenarios que arrancan en oscuro y cambian a claro.
- El PR #6 añadió los escenarios que la decisión 9 prometía: botón atrás con y sin datos pendientes, recarga sin datos persistidos (comparación estructural del almacenamiento) y "Volver conservando datos". La prueba del botón atrás demostró que el parche de `replaceState` en `leave-confirmation.js` no hacía falta y se eliminó; la decisión 9 recoge el resultado. `transfer.feature` tiene 21 escenarios.
- 7.2 sigue pendiente como limitación conocida: falta la revisión manual con lector de pantalla y en móvil real.

## Workflow follow-up

- Resumir lo entregado y las pruebas que lo cubren antes de archivar el cambio.
- Archivar `setup-open-cells-app`, `add-otp-login` y `add-accounts-dashboard` antes que este cambio.
