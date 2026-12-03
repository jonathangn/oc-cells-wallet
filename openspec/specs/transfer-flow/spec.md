# transfer-flow Specification

## Purpose

Permitir transferir dinero entre cuentas propias o a beneficiarios en tres pasos claros, con validaciones comprensibles, confirmación explícita antes de enviar, protección contra duplicados y un comprobante final.

## Requirements

### Requirement: Ruta y estructura
La app SHALL ofrecer la ruta privada `transfer` en `#!/transfer`, con un único `h1` "Transferir dinero", un `fin-stepper` de tres pasos ("Monto", "Destinatario", "Confirmación") y el contenido del paso actual con su encabezado de nivel 2.

#### Scenario: Entrada a la transferencia
- **GIVEN** una sesión iniciada
- **WHEN** la persona abre `#!/transfer`
- **THEN** se muestra el paso 1 con el stepper indicando "Paso 1 de 3"

### Requirement: Puntos de entrada
El dashboard y el detalle de cuenta SHALL ofrecer un enlace "Hacer una transferencia" hacia `transfer`, y la cuenta seleccionada en `ch-selected-account` MUST usarse como origen por defecto si es elegible.

#### Scenario: Entrada desde el dashboard con una cuenta elegida
- **GIVEN** la cuenta corriente seleccionada en el dashboard
- **WHEN** la persona activa "Hacer una transferencia"
- **THEN** la cuenta corriente aparece como origen en el paso 1

#### Scenario: Cuenta de crédito seleccionada
- **GIVEN** la tarjeta de crédito seleccionada
- **WHEN** la persona entra a la transferencia
- **THEN** el origen queda sin preselección y la tarjeta de crédito no aparece como opción

### Requirement: Paso 1, origen y monto
El paso 1 SHALL pedir la cuenta de origen con un `fin-select` (solo cuentas de ahorros y corriente, mostrando nombre y número enmascarado, sin saldos) y el monto con un `fin-amount-input` en COP, con un botón "Continuar".

#### Scenario: Opciones de origen
- **WHEN** se muestra el paso 1
- **THEN** el selector lista solo las cuentas de ahorros y corriente con su número enmascarado y ningún saldo

### Requirement: Validación del paso 1
Al continuar, el paso 1 SHALL exigir origen, monto mayor o igual a 1.000 COP y no mayor al saldo disponible de la cuenta, mostrando errores por campo sin revelar el saldo, y MUST mover el foco al primer campo inválido.

#### Scenario: Monto vacío
- **WHEN** la persona continúa sin escribir un monto
- **THEN** se muestra el error de monto requerido y el foco va al campo del monto

#### Scenario: Saldo insuficiente
- **GIVEN** una cuenta con saldo menor al monto escrito
- **WHEN** la persona continúa
- **THEN** se muestra "Saldo insuficiente" sin mostrar el saldo y se permanece en el paso 1

#### Scenario: Origen sin elegir
- **WHEN** la persona continúa sin elegir origen
- **THEN** se muestra el error de origen requerido y el foco va al selector

#### Scenario: Paso 1 válido
- **GIVEN** origen elegido y un monto de "100000" menor al saldo
- **WHEN** la persona continúa
- **THEN** se muestra el paso 2

### Requirement: Paso 2, destinatario y concepto
El paso 2 SHALL pedir el destinatario con un `fin-select` agrupado ("Mis cuentas", excluyendo el origen, y "Beneficiarios") con nombre y número enmascarado, y un concepto opcional de hasta 40 caracteres con `fin-input`, con botones "Atrás" y "Continuar".

#### Scenario: Opciones de destino
- **GIVEN** el origen "Cuenta de ahorros"
- **WHEN** se muestra el paso 2
- **THEN** "Mis cuentas" no incluye la cuenta de ahorros y "Beneficiarios" lista los beneficiarios

#### Scenario: Destino sin elegir
- **WHEN** la persona continúa sin elegir destinatario
- **THEN** se muestra el error de destinatario requerido y el foco va al selector

#### Scenario: Concepto demasiado largo
- **WHEN** la persona escribe más de 40 caracteres en el concepto
- **THEN** el campo no admite más caracteres

### Requirement: Navegación entre pasos conservando datos
La persona SHALL poder volver a pasos completados con "Atrás" o con el stepper sin perder los valores escritos, y MUST NOT poder saltar a pasos no completados.

#### Scenario: Volver al paso 1
- **GIVEN** el paso 2 con un destinatario elegido
- **WHEN** la persona vuelve al paso 1 y luego continúa dos veces
- **THEN** el monto, el origen y el destinatario siguen elegidos

#### Scenario: Saltar adelante
- **GIVEN** el paso 1
- **WHEN** la persona intenta activar el paso 3 en el stepper
- **THEN** no hay navegación porque el paso no es interactivo

### Requirement: Foco y anuncio al cambiar de paso
Al cambiar de paso, la página SHALL mover el foco al encabezado del nuevo paso, y el stepper MUST anunciar "Paso N de 3" con el nombre del paso.

#### Scenario: Avanzar
- **WHEN** la persona avanza del paso 1 al 2
- **THEN** el foco está en el encabezado del paso 2 y se anuncia "Paso 2 de 3: Destinatario"

### Requirement: Paso 3, confirmación
El paso 3 SHALL mostrar un resumen (origen con número enmascarado, destinatario con número enmascarado, monto formateado en COP, concepto, fecha "Hoy") y los botones "Atrás" y "Confirmar transferencia", y MUST NOT mostrar saldos ni números de cuenta completos.

#### Scenario: Resumen
- **GIVEN** una transferencia de "100000" de la cuenta de ahorros a un beneficiario
- **WHEN** se muestra el paso 3
- **THEN** el resumen muestra los nombres, los números enmascarados y "$ 100.000" sin saldos

### Requirement: Envío único e idempotente
Al confirmar, la página SHALL enviar la transferencia con una clave de idempotencia generada para ese intento, mostrar el botón en estado de carga, ignorar activaciones repetidas mientras se envía y reutilizar la misma clave en los reintentos, generando una clave nueva solo si cambian los datos.

#### Scenario: Doble clic
- **WHEN** la persona activa "Confirmar transferencia" dos veces seguidas
- **THEN** se envía una sola solicitud y se crea una sola transferencia

#### Scenario: Reintento tras fallo de red
- **GIVEN** una transferencia cuya respuesta se perdió por un fallo de red
- **WHEN** la persona activa "Reintentar"
- **THEN** se reutiliza la clave de idempotencia y existe un solo movimiento

#### Scenario: Datos modificados
- **GIVEN** un intento fallido
- **WHEN** la persona vuelve y cambia el monto
- **THEN** el siguiente envío usa una clave nueva

### Requirement: Resultado exitoso
Tras una transferencia exitosa, la página SHALL mostrar un resultado con `fin-alert` de éxito, el comprobante (referencia, monto, fecha y hora, origen y destino enmascarados) y las acciones "Hacer otra transferencia" y "Volver a mis cuentas", mover el foco al título del resultado, anunciarlo y invalidar las cachés de cuentas y movimientos.

#### Scenario: Transferencia exitosa
- **WHEN** la persona confirma una transferencia válida
- **THEN** se muestra "Transferencia exitosa" con la referencia y los datos del comprobante y el foco está en el título del resultado

#### Scenario: Saldos actualizados
- **GIVEN** una transferencia exitosa de "100000" desde la cuenta de ahorros
- **WHEN** la persona vuelve al dashboard
- **THEN** el primer movimiento de esa cuenta es la transferencia en "Hoy" y el saldo es 100000 menor

#### Scenario: Hacer otra transferencia
- **WHEN** la persona activa "Hacer otra transferencia"
- **THEN** vuelve el paso 1 con los campos vacíos y el stepper en "Paso 1 de 3"

### Requirement: Errores de negocio
Ante `insufficient-funds` o `limit-exceeded`, la página SHALL volver al paso 1 con el error en el campo del monto (con el límite formateado si aplica); ante `invalid-destination` o `same-account`, al paso 2 con el error en el destinatario; y MUST conservar los datos escritos.

#### Scenario: Límite por transferencia
- **WHEN** la persona confirma una transferencia de "6000000"
- **THEN** vuelve al paso 1 con el error "El monto máximo por transferencia es $ 5.000.000"

#### Scenario: Beneficiario bloqueado
- **WHEN** la persona confirma una transferencia al beneficiario bloqueado
- **THEN** vuelve al paso 2 con el error de destinatario no disponible y el monto sigue escrito

### Requirement: Errores de red y del servidor
Ante `network-error`, `timeout` o `server-error`, la página SHALL permanecer en el paso 3 con un `fin-alert` de error y un botón de reintento, sin duplicar la transferencia, y el error MUST anunciarse con rol de alerta.

#### Scenario: Error del servidor
- **GIVEN** la app abierta con `?mock=server-error`
- **WHEN** la persona confirma la transferencia
- **THEN** se muestra el error con "Reintentar" y se permanece en el paso 3

### Requirement: Estados de carga y error de datos iniciales
Mientras se cargan cuentas y beneficiarios, la página SHALL mostrar un estado de carga accesible, y si fallan MUST mostrar un error con reintento; sin cuentas elegibles, MUST mostrar un mensaje con un enlace a "Mis cuentas".

#### Scenario: Cargando
- **GIVEN** la app abierta con `?mock=slow`
- **WHEN** se entra a la transferencia
- **THEN** se muestra un estado de carga con anuncio y el formulario no es interactivo

#### Scenario: Sin cuentas
- **GIVEN** la app abierta con `?mock=empty`
- **WHEN** se entra a la transferencia
- **THEN** se muestra "No tienes cuentas desde las cuales transferir" con el enlace a "Mis cuentas"

### Requirement: Salida protegida
La página SHALL registrar una guarda de salida mientras haya datos escritos sin enviar y desactivarla al completar la transferencia o reiniciar el flujo, mostrando `cw-confirm-dialog` al intentar salir.

#### Scenario: Salir con datos escritos
- **GIVEN** el paso 2 con un monto escrito en el paso 1
- **WHEN** la persona navega a `home`
- **THEN** aparece el diálogo "¿Salir de la transferencia?" y, al elegir "Salir", se muestra `home`

### Requirement: Datos sensibles
La página MUST NOT guardar el borrador en ningún almacenamiento ni registrarlo en consola, SHALL descartarlo al cerrar sesión o al salir, y no recuperarlo tras recargar.

#### Scenario: Recarga
- **GIVEN** datos escritos en el paso 1
- **WHEN** se recarga la página y se vuelve a `transfer`
- **THEN** el formulario está vacío

### Requirement: Accesibilidad y diseño
La página SHALL ser completable solo con teclado, cumplir contraste AA en ambos temas, usar el resumen compacto del stepper en móvil y MUST NOT producir desplazamiento horizontal desde 320 px.

#### Scenario: Solo teclado
- **WHEN** una persona completa los tres pasos y confirma usando solo el teclado
- **THEN** puede hacerlo sin usar el puntero y el foco nunca queda en `body`

### Requirement: Textos traducidos y formato
Todos los textos SHALL salir de claves `cw.transfer.*` en `es` y `en`, y los montos y fechas MUST usar es-CO/COP.

#### Scenario: Transferencia en inglés
- **GIVEN** idioma `en`
- **WHEN** se recorre el flujo
- **THEN** títulos, etiquetas, errores y resultado están en inglés y los montos mantienen el formato COP

### Requirement: Escenarios BDD ejecutables
Los flujos críticos SHALL estar escritos como escenarios Gherkin en `cypress/e2e/features/transfer.feature` y cubrir: transferencia exitosa a un beneficiario con reflejo en el dashboard, validaciones del paso 1, volver conservando datos, límite por transferencia, beneficiario bloqueado, doble clic, reintento tras respuesta perdida sin duplicado, salida confirmada y cancelada, y recorrido solo con teclado.

#### Scenario: Cobertura de escenarios
- **WHEN** se ejecuta `pnpm run e2e`
- **THEN** corren y pasan todos los escenarios de `transfer.feature`
