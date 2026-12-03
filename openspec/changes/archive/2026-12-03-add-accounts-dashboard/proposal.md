## Why

Tras entrar, lo primero que una persona espera de una app bancaria es ver sus cuentas y sus últimos movimientos con los datos sensibles protegidos. Este cambio reemplaza el saludo provisional de `home` por el dashboard real y estrena en un flujo completo `fin-account-card`, `fin-transaction-list` y los estados de carga, vacío y error, además de preparar la selección de cuenta de origen que usará la transferencia.

## What Changes

- Dashboard en `home` (`/`): saludo, tarjetas de cuenta seleccionables con saldo oculto por defecto y los movimientos recientes de la cuenta seleccionada, con estados de carga, vacío y error por sección.
- Página de detalle de cuenta (`/accounts/:accountId`) con la tarjeta y la lista de movimientos más reciente de esa cuenta.
- Componente propio `cw-transaction-detail`: diálogo modal nativo con el detalle de un movimiento, con foco gestionado.
- API simulada de cuentas y movimientos con fixtures ficticios y relativos a la fecha actual, más data managers con caché en memoria invalidable.
- Canal `ch-selected-account` con la cuenta seleccionada para que otras páginas (la transferencia) la reutilicen.
- Escenarios BDD del dashboard y del detalle, con comprobaciones de accesibilidad en ambos temas e idiomas.

## Capabilities

### New Capabilities
- `accounts-dashboard`: dashboard de cuentas y movimientos recientes en `home`, con selección de cuenta y estados.
- `account-detail`: página de detalle de una cuenta con su lista de movimientos.
- `transaction-detail`: diálogo con el detalle de un movimiento.
- `accounts-api`: endpoints simulados, fixtures y data managers de cuentas y movimientos.

### Modified Capabilities
<!-- Ninguna: las specs de los cambios previos aún no están archivadas. El requisito de `home` privada con saludo de `add-otp-login` se mantiene (el saludo pasa al dashboard); el escenario del h1 de `setup-open-cells-app` se ajustó a "título traducido de la página". -->

## Impact

- Código nuevo: `src/pages/home/` (dashboard), `src/pages/account-detail/`, `src/components/cw-transaction-detail/`, `src/data/accounts-manager.js` y `transactions-manager.js`, `src/mocks/handlers/accounts.js`, fixtures de cuentas y movimientos, claves `cw.accounts.*`, `cw.account-detail.*`, `cw.transaction-detail.*` y `cw.category.*`, y `cypress/e2e/features/accounts.feature`.
- Modifica: `src/router/routes.js` (ruta `account-detail` privada) y la página `home` (dashboard).
- Sin dependencias de runtime nuevas.
- Depende de `add-otp-login` (sesión, rutas privadas, recursos protegidos) y de `fin-account-card` y `fin-transaction-list` de fin-elements (`add-core-components` y `add-flow-components`).
- Requisitos de la oferta cubiertos: Cells (canales, controllers, parámetros de ruta), Web Components, Sass, testing unitario y E2E, BDD, accesibilidad.

## Fuera de alcance

- Transferencias y cualquier operación que modifique saldos (`add-transfer-flow`).
- Filtros, búsqueda, exportación y paginación de movimientos (se muestran los más recientes).
- Gráficas, presupuestos, categorías editables y saldo total consolidado.
- Varias monedas: todas las cuentas del MVP son en COP.
- Caché persistente entre visitas y actualización en segundo plano.
