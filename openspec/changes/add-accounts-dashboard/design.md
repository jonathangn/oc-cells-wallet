# Design

## Context

Se apoya en `add-otp-login` (sesión, interceptor, `http-client` con token, registro de limpieza de datos, canal `ch-session`) y en `setup-open-cells-app` (`CwPage`, MSW con escenarios, i18n, `announcer`). fin-elements aporta `fin-account-card` (saldo y número protegidos, `selectable`, `loading`), `fin-transaction-list` (agrupación por día, estados, `fin-transaction-select`, `fin-retry`) y `fin-alert`. Open Cells entrega los parámetros de ruta en la propiedad `params` de la página y mantiene el último valor de cada canal. Motivación y alcance: ver `proposal.md`; requisitos: ver `specs/`.

## Goals / Non-Goals

**Goals:**
- Un dashboard que pruebe de extremo a extremo los componentes de dominio con datos coherentes, estados reales y accesibilidad.
- Una selección de cuenta reutilizable por la transferencia.

**Non-Goals:**
- Operaciones que cambien saldos, filtros, paginación o gráficas.

## Decisions

**Estructura**
```
src/pages/home/home-page.js                      # dashboard
src/pages/account-detail/account-detail-page.js
src/components/cw-transaction-detail/
src/data/accounts-manager.js, transactions-manager.js
src/mocks/handlers/accounts.js, fixtures/accounts.js, fixtures/transactions.js
cypress/e2e/features/accounts.feature
```

1. **Responsabilidades.** Páginas: presentación, selección, foco y anuncios. Data managers: llamadas, normalización, caché en memoria y cancelación. Canal `ch-selected-account`: cuenta elegida compartida con otras páginas. `ch-session`: solo para el saludo.
2. **El dashboard vive en `home`.** Mantener la ruta `home` evita cambiar el destino por defecto del login y los enlaces existentes; `account-detail` es una ruta privada nueva (`/accounts/:accountId`), privada por defecto porque el interceptor trata como privado todo lo que no esté en la lista pública.
3. **Cuenta seleccionada: canal, no estado global.** La página consume `ch-selected-account` con una propiedad enlazada (`static inbounds`) y publica con `pageController.publish` al elegir; el último valor se conserva, así que al volver se restaura y, al entrar a la transferencia, se puede preseleccionar el origen. Si el identificador guardado no existe en la lista, se usa la primera cuenta.
4. **Exclusividad en la página.** `fin-account-card` es un botón con `aria-pressed` sin conocimiento de las demás; la página mantiene `selectedAccountId`, marca `selected` solo en una tarjeta y trata `fin-selected-change` con `selected: false` como un intento de deseleccionar ignorado. Alternativa: un componente de grupo con navegación por flechas, que quedó fuera de fin-elements.
5. **Carga en dos pasos con "última solicitud gana".** Primero `accountsManager.list()`; con la cuenta elegida, `transactionsManager.listByAccount(id, { limit: 5, signal })`. Cada carga usa un `AbortController` propio y un identificador de petición; las respuestas de una petición cancelada o superada se descartan. `onPageLeave` cancela todo.
6. **Estados por sección.** Cuentas: `loading` (3 tarjetas de esqueleto), vacío, error con reintento. Movimientos: el `loading`, el vacío y el `error` los gestiona `fin-transaction-list` con `fin-retry` que solo repite la solicitud de movimientos. Un fallo de movimientos no oculta las tarjetas.
7. **Cache en memoria sin SWR.** Los managers guardan el último resultado por recurso (cuentas; movimientos por cuenta y límite) durante la sesión, se registran en `registry.js` para limpiarse al cerrar sesión y exponen `invalidate()` para que la transferencia fuerce datos nuevos. Se descartó "stale-while-revalidate" para no complicar el MVP; cada entrada a la página consulta el manager, que responde de caché si es válida.
8. **Fixtures relativos al día actual.** Los movimientos se generan con desfases en días respecto del reloj (hoy, ayer, hace 3 días…) y montos fijos, de modo que siempre aparezcan "Hoy" y "Ayer" sin fechas escritas a mano; con reloj inyectable en pruebas. Números de cuenta con un prefijo ficticio documentado que no es válido para ninguna entidad.
9. **Detalle del movimiento con `<dialog>` nativo.** `cw-transaction-detail` usa `showModal()`: aporta inertización del resto de la página, trampa de foco, Escape y restauración del foco al elemento previo sin código propio; el clic fuera se resuelve comparando el objetivo del clic con el diálogo. Alternativa: panel propio con `aria-modal`, que obliga a implementar trampa de foco y restauración a mano. La restauración del foco hacia una fila dentro del Shadow DOM de `fin-transaction-list` se verifica en E2E.
10. **Categorías con claves i18n.** El API devuelve la categoría como código (`groceries`, `transport`…); la interfaz usa `cw.category.<código>` con respaldo "Otros/Other". Las descripciones (comercios ficticios) vienen de los datos y no se traducen.
11. **Anuncios.** Al cambiar la cuenta se anuncia por `announcer` ("Mostrando movimientos de {name}"); la carga usa `role="status"`; el enlace "Ver todos los movimientos" es un enlace real (`<a href="#!/accounts/:id">`) y no un botón que navegue, para conservar el comportamiento nativo (clic medio, copiar enlace).
12. **Detalle por enlace directo.** `account-detail` lee `params.accountId` (también en cambios de parámetro sin salir de la ruta), pide la cuenta y sus movimientos (límite 50) y maneja `not-found` con un estado dedicado.
13. **Rendimiento.** Máximo 5 movimientos en el dashboard y 50 en el detalle, bien por debajo del límite de 200 de `fin-transaction-list`.

## Risks / Trade-offs

- [Restaurar el foco a una fila dentro de un Shadow DOM tras cerrar el `<dialog>`] → Prueba E2E con teclado; si falla, guardar una referencia a la fila y llamar a `focus()` en el evento de cierre.
- [Fixtures relativos al día actual pueden producir datos distintos entre ejecuciones y volver frágiles las pruebas] → Reloj inyectable en pruebas unitarias y aserciones por estructura ("hay un grupo Hoy") en E2E, no por fechas absolutas.
- [Cache en memoria puede mostrar saldos viejos tras una transferencia] → `invalidate()` obligatorio en el flujo de transferencia, cubierto por un escenario de `add-transfer-flow`.
- [Selección con exclusividad en la página puede desincronizarse con el canal] → Una única fuente de verdad (`selectedAccountId`) derivada del canal y pruebas de cambio rápido de cuenta.
- [La semántica `aria-pressed` de tarjetas seleccionables es menos expresiva que un grupo de radio] → Documentada en fin-elements; se revalúa con pruebas manuales en lector de pantalla.

## Migration Plan

Sin migración. Rollback: revertir el merge de `feature/add-accounts-dashboard`; `home` vuelve al saludo provisional de `add-otp-login`. Contrato para `add-transfer-flow`: el canal `ch-selected-account`, `accountsManager.invalidate()` y los endpoints de cuentas.

## Open Questions

- Lista final de categorías y comercios ficticios: se define con los fixtures sin afectar specs ni tareas.
