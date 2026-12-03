# Design

## Context

Se apoya en `add-accounts-dashboard` (data managers con caché invalidable, canal `ch-selected-account`, `cw-transaction-detail` como referencia de diálogo nativo), `add-otp-login` (interceptor de rutas en `main.js`, sesión, registro de limpieza) y `setup-open-cells-app` (`CwPage`, `announcer`, `http-client`). fin-elements aporta `fin-stepper` (controlado, con región `aria-live`), `fin-amount-input`, `fin-select` (con `<optgroup>` por slot), `fin-input`, `fin-button` y `fin-alert`. Según la documentación de Open Cells, una navegación interceptada se publica en el canal privado `__oc_intercepted_navigation` con `from` y `to`, y el interceptor también atrapa el botón atrás. Motivación y alcance: ver `proposal.md`; requisitos: ver `specs/`.

## Goals / Non-Goals

**Goals:**
- Un flujo de transferencia que se comporte como el de un banco: validación clara, confirmación explícita, sin duplicados y sin perder datos por accidente.
- Reutilizar la guarda de salida y el diálogo en otros flujos.

**Non-Goals:**
- Segundo factor para confirmar, gestión de beneficiarios y comprobantes descargables.

## Decisions

**Estructura**
```
src/pages/transfer/transfer-page.js      # presentación, foco, anuncios
src/pages/transfer/transfer-flow.js      # máquina de estados y validaciones (sin DOM)
src/components/cw-confirm-dialog/
src/shared/leave-guard.js                # registro de guardas y beforeunload
src/data/beneficiaries-manager.js, transfers-manager.js
src/mocks/handlers/transfers.js, fixtures/beneficiaries.js
cypress/e2e/features/transfer.feature
```

1. **Responsabilidades.** Página: pasos, foco y anuncios. `transfer-flow.js`: estado (paso, valores, errores, intento de envío con su clave), validaciones y transiciones; recibe los managers. Data managers: HTTP, normalización y `DataError`. Canal `__oc_intercepted_navigation`: aviso de salida cancelada. `ch-selected-account`: origen por defecto.
2. **Máquina de estados pura** (`step1` → `step2` → `step3` → `submitting` → `done`, con rutas de error de regreso a un paso), como `login-flow.js`: las reglas de negocio son numerosas y se prueban sin DOM.
3. **Saldo nunca en pantalla.** Las opciones del origen muestran nombre y número enmascarado, sin saldo. La comprobación de "saldo insuficiente" usa el saldo que ya tiene el manager en memoria al continuar del paso 1 y el error usa un mensaje sin cifras; no se pasa `max` a `fin-amount-input`, porque su mensaje de máximo mostraría el saldo. La API valida de nuevo por si hubo una carrera. El límite por transferencia sí se muestra formateado, porque no es un dato sensible.
4. **Elegibilidad.** Origen: solo ahorros y corriente. Destino: cuentas propias distintas al origen y todos los beneficiarios. Los beneficiarios bloqueados aparecen igual (la persona no sabe que lo están) y la API responde `invalid-destination`, lo que permite probar ese error de negocio de extremo a extremo.
5. **Idempotencia por intento.** Al llegar al paso 3 se genera `crypto.randomUUID()` como clave y se envía en la cabecera `Idempotency-Key`; se reutiliza en los reintentos y se regenera solo si cambian origen, destino, monto o concepto. El simulador guarda el resultado por clave y, si el cuerpo coincide, devuelve el mismo; si no, responde 409. Alternativa: confiar solo en deshabilitar el botón, descartada porque no protege frente a respuestas perdidas.
6. **Doble envío.** El estado `submitting` ignora nuevas activaciones y el botón muestra `loading`; la idempotencia es la segunda barrera.
7. **Respuesta perdida simulada** (`transfer-lost-response`): el handler procesa la primera solicitud pero devuelve un error de red (`HttpResponse.error()`), para demostrar que el reintento con la misma clave no duplica. Otros escenarios: `server-error` (500) y `slow`.
8. **Guarda de salida y interceptor.** `leave-guard.js` guarda `{ pageName, isDirty }`. El interceptor de `main.js`, tras la comprobación de sesión (que tiene prioridad), consulta la guarda de la página de origen (`navigation.from.page`) y, si hay datos sin enviar, devuelve `{ intercept: true }` sin redirección. La página se suscribe a `__oc_intercepted_navigation` y abre `cw-confirm-dialog`; al elegir "Salir" llama a `leaveGuard.release()` y navega a `to.page` con `to.params`. Es el caso de uso que la documentación describe ("detectar si una persona va a abortar un proceso").
9. **Botón atrás y URL.** La documentación indica que el interceptor atrapa la navegación del navegador, pero no aclara qué ocurre con el hash. La prueba E2E del botón atrás con datos pendientes resolvió la duda: el hash no cambia (`#!/transfer` antes y después de `cy.go('back')`), porque cancelar la navegación también cancela el cambio de hash, y `history.replaceState` nunca llega a llamarse. Por eso el parche de URL no existe: se implementó, la prueba demostró que era código muerto y se eliminó. Los escenarios «Atrás con datos pendientes» y «Atrás sin datos pendientes» custodian ese comportamiento.
10. **`beforeunload` solo con guarda activa**: se registra al activar la guarda y se retira al liberarla o al completar la transferencia; el navegador muestra su aviso genérico (el texto no es personalizable).
11. **El borrador no se persiste.** Vive en la instancia de la página (y en el `transfer-flow`), no en canales ni almacenamiento, porque contiene datos de una operación financiera; se pierde al recargar o al cerrar sesión (que además destruye la página por la limpieza de sesión).
12. **Resultado como vista, no como cuarto paso.** El stepper tiene 3 pasos; el resultado reemplaza el contenido y oculta el stepper, con foco en su título. "Hacer otra transferencia" reinicia el flujo y la guarda.
13. **Foco por paso.** Al cambiar de paso se enfoca el `h2` (con `tabindex="-1"`) y el stepper anuncia "Paso N de 3"; el lector puede leer el título dos veces, algo que se valida manualmente. `fin-stepper` no gestiona foco (documentado en fin-elements).
14. **Selector de destino con `fin-select` y `<optgroup>`**: "Mis cuentas" y "Beneficiarios", con el texto "nombre · número enmascarado". Alternativa descartada: dos controles separados, que alargan el paso sin aportar claridad.
15. **Mutación del estado del simulador.** El handler de transferencias modifica los saldos y añade movimientos en memoria, usando las mismas estructuras que los handlers de cuentas; el reinicio de `resetMockState()` lo limpia en pruebas. Al terminar con éxito, `transfersManager` invalida las cachés de cuentas y movimientos, así el dashboard muestra datos nuevos al volver.
16. **`http-client`** admite cabeceras personalizadas por solicitud (necesario para `Idempotency-Key`) sin cambiar los demás usos.
17. **`cw-confirm-dialog`** reutiliza el patrón de `cw-transaction-detail` (`<dialog>` nativo, foco inicial en la acción segura, Escape como "seguir"), de modo que el foco vuelva solo al elemento previo.

## Risks / Trade-offs

- [La semántica del interceptor ante el botón atrás y el hash no está especificada en la documentación] → Prueba E2E específica, que mostró que el hash no cambia al cancelar la navegación; el plan B (`history.replaceState`) no fue necesario y se retiró.
- [La sincronización entre guarda, interceptor y diálogo puede dejar la guarda activa por error] → Un único punto (`leave-guard.js`) con `release()` y pruebas de los cuatro caminos (seguir, salir, completar, sesión vencida).
- [El saldo vive en memoria del manager aunque no se muestre] → Aceptable para datos ficticios; documentado en el README.
- [Duplicar títulos por el foco y el anuncio del stepper puede ser molesto en lectores de pantalla] → Verificación manual con VoiceOver o NVDA y, si molesta, enfocar el contenedor del paso en vez del `h2`.
- [Un flujo con 3 pasos, resultado, errores de negocio y guarda es el cambio más grande del wallet] → Máquina de estados probada sin DOM y orden de tareas por riesgo; si falta tiempo, la guarda de salida puede pasar a un cambio posterior sin afectar al resto.

## Migration Plan

Sin migración. Rollback: revertir el merge de `feature/add-transfer-flow`; los enlaces de entrada desaparecen con él. La guarda de salida y `cw-confirm-dialog` quedan como contrato reutilizable para flujos futuros.

## Open Questions

- Nombres de beneficiarios y entidades ficticias: se fijan con los fixtures sin afectar specs ni tareas.
