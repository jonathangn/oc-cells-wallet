## Why

La transferencia es el segundo flujo crítico del wallet y el que reúne todo lo aprendido: validación de montos, pasos con estado, confirmación antes de una acción irreversible, errores de negocio, protección contra duplicados y salida confirmada de un flujo a medias con el interceptor de Open Cells. Es el flujo que mejor demuestra criterio de producto bancario y el que más se beneficia de escenarios BDD.

## What Changes

- Página `transfer` (`/transfer`) en 3 pasos con `fin-stepper`: monto y origen, destinatario y confirmación, más una vista de resultado con comprobante.
- Validaciones por paso con `fin-amount-input`, `fin-select` y `fin-input`, sin mostrar saldos y con foco en el primer error.
- Envío con clave de idempotencia y protección contra doble envío; reintento seguro ante fallos de red.
- Manejo de errores de negocio (saldo insuficiente, límite por transferencia, destino no válido o bloqueado) devolviendo a la persona al paso correspondiente.
- Confirmación al abandonar el flujo con datos sin enviar, usando el interceptor y el canal `__oc_intercepted_navigation` de Open Cells, y aviso del navegador al cerrar o recargar.
- Componente propio `cw-confirm-dialog` (diálogo nativo reutilizable).
- API simulada de beneficiarios y transferencias con idempotencia y mutación del estado en memoria, de modo que saldos y movimientos del dashboard se actualicen.
- Puntos de entrada "Hacer una transferencia" en el dashboard y en el detalle de cuenta.
- Escenarios BDD del flujo de transferencia, incluida la accesibilidad por teclado.

## Capabilities

### New Capabilities
- `transfer-flow`: página de transferencia en 3 pasos con validaciones, confirmación, resultado y manejo de errores.
- `leave-confirmation`: protección de salida de flujos con datos sin guardar mediante el interceptor y un diálogo de confirmación.
- `transfers-api`: beneficiarios y transferencias simulados con reglas de negocio e idempotencia.

### Modified Capabilities
<!-- Ninguna: las specs de los cambios previos aún no están archivadas. Se extienden sin cambiar requisitos existentes el interceptor de `add-otp-login` (guardas de salida) y el dashboard y el detalle de cuenta de `add-accounts-dashboard` (enlace de entrada). -->

## Impact

- Código nuevo: `src/pages/transfer/`, `src/pages/transfer/transfer-flow.js`, `src/components/cw-confirm-dialog/`, `src/shared/leave-guard.js`, `src/data/beneficiaries-manager.js` y `transfers-manager.js`, `src/mocks/handlers/transfers.js`, fixtures de beneficiarios, claves `cw.transfer.*` y `cw.leave-confirm.*`, y `cypress/e2e/features/transfer.feature`.
- Modifica: `src/router/routes.js` (ruta `transfer` privada), el interceptor de `main.js` (consulta de guardas de salida), `http-client` (cabeceras personalizadas) y las páginas `home` y `account-detail` (enlace de entrada).
- Sin dependencias de runtime nuevas.
- Depende de `add-accounts-dashboard` (cuentas, `ch-selected-account`, invalidación de caché) y de `fin-stepper`, `fin-amount-input`, `fin-select`, `fin-input`, `fin-button` y `fin-alert` de fin-elements.
- Requisitos de la oferta cubiertos: Cells (interceptor, canales, controllers), Web Components, testing unitario y E2E, BDD, accesibilidad.

## Fuera de alcance

- Confirmación de la transferencia con un segundo código OTP.
- Alta, edición o eliminación de beneficiarios y transferencias a cuentas externas con datos libres.
- Transferencias programadas o recurrentes, comisiones, conversión de divisas y varias monedas.
- Comprobante descargable o compartible y notificaciones.
- Persistencia del borrador entre recargas (los datos de una transferencia son sensibles y no se guardan).
