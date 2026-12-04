# account-detail Specification

## Purpose

Mostrar el detalle de una cuenta con su lista de movimientos más reciente, accesible por enlace directo y por navegación desde el dashboard.

## Requirements

### Requirement: Ruta y parámetros
La app SHALL ofrecer la ruta privada `account-detail` en `#!/accounts/:accountId`, recibir el identificador en la propiedad `params` de la página, y mostrar un único `h1` con el nombre de la cuenta.

#### Scenario: Entrada desde el dashboard
- **WHEN** la persona activa "Ver todos los movimientos" de la cuenta de ahorros
- **THEN** la URL es `#!/accounts/<id>` y se muestra el detalle de esa cuenta

#### Scenario: Enlace directo con sesión
- **GIVEN** una sesión iniciada
- **WHEN** se abre `#!/accounts/<id>` directamente
- **THEN** se muestra el detalle de la cuenta

#### Scenario: Enlace directo sin sesión
- **GIVEN** una persona sin sesión
- **WHEN** abre `#!/accounts/<id>`
- **THEN** se muestra `login`, y tras entrar llega al detalle de esa cuenta

### Requirement: Contenido del detalle
El detalle SHALL mostrar la `fin-account-card` de la cuenta (no seleccionable, con saldo oculto por defecto) y un `fin-transaction-list` con hasta 50 movimientos, un enlace "Volver a mis cuentas" y la cuenta seleccionada en el canal `ch-selected-account` actualizada con esta cuenta.

#### Scenario: Con movimientos
- **WHEN** se muestra el detalle de una cuenta con movimientos
- **THEN** se ve la tarjeta con saldo oculto, la lista agrupada por día y el enlace para volver

#### Scenario: Cuenta seleccionada
- **WHEN** se entra al detalle de la cuenta corriente
- **THEN** `ch-selected-account` publica el identificador de esa cuenta

### Requirement: Cuenta no encontrada
Si la API responde `not-found`, la página SHALL mostrar un mensaje traducido de cuenta no encontrada con un enlace para volver a mis cuentas, sin mostrar datos.

#### Scenario: Identificador inválido
- **WHEN** se abre `#!/accounts/no-existe` con sesión
- **THEN** se muestra "No encontramos esta cuenta" con el enlace de regreso

### Requirement: Estados de carga, vacío y error
La página SHALL mostrar la tarjeta y la lista en estado de carga mientras llegan los datos, el mensaje vacío de la lista si la cuenta no tiene movimientos, y un error con reintento si falla la carga de la cuenta o de los movimientos.

#### Scenario: Cargando
- **GIVEN** la app abierta con `?mock=slow`
- **WHEN** se entra al detalle
- **THEN** se ven la tarjeta y la lista en carga, sin datos

#### Scenario: Error en movimientos
- **GIVEN** que falla la solicitud de movimientos
- **WHEN** se muestra el detalle
- **THEN** la tarjeta sigue visible y la lista muestra el error con reintento

### Requirement: Detalle de un movimiento
La selección de un movimiento SHALL abrir el diálogo de `transaction-detail` y, al cerrarlo, el foco MUST volver al movimiento que lo abrió.

#### Scenario: Abrir y cerrar
- **WHEN** la persona abre y cierra el detalle de un movimiento con el teclado
- **THEN** el foco vuelve a la fila del movimiento

### Requirement: Foco y título
Al entrar, la página SHALL actualizar `document.title` con el nombre de la cuenta y mover el foco al `h1`, y al volver al dashboard con el enlace de regreso MUST conservar la cuenta seleccionada.

#### Scenario: Título del documento
- **WHEN** se muestra el detalle de "Cuenta de ahorros"
- **THEN** `document.title` contiene "Cuenta de ahorros"

### Requirement: Cancelación al salir
Al abandonar la página, SHALL cancelar las solicitudes en curso, y si cambia el parámetro `accountId` sin salir de la ruta MUST cargar la nueva cuenta descartando respuestas de la anterior.

#### Scenario: Cambio de parámetro
- **GIVEN** el detalle de la cuenta A en carga
- **WHEN** la ruta cambia a la cuenta B
- **THEN** solo se muestran datos de B

### Requirement: Accesibilidad y textos
La página SHALL cumplir contraste AA en ambos temas, no producir desplazamiento horizontal desde 320 px y obtener sus textos de claves `cw.account-detail.*` en `es` y `en`.

#### Scenario: Detalle en inglés
- **GIVEN** idioma `en`
- **WHEN** se muestra el detalle de una cuenta
- **THEN** el enlace de regreso y los mensajes de estado están en inglés
