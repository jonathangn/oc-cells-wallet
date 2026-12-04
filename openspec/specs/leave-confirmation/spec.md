# leave-confirmation Specification

## Purpose

Evitar perder datos sin querer al abandonar un flujo a medias, pidiendo confirmación mediante el interceptor de Open Cells y un diálogo accesible, también ante el botón atrás y el cierre de la pestaña.

## Requirements

### Requirement: Registro de guardas de salida
La app SHALL ofrecer un registro de guardas de salida (`setLeaveGuard(pageName, isDirty)` y `clearLeaveGuard(pageName)`) que el interceptor consulte antes de permitir una navegación que abandona la página registrada, y una guarda MUST poder liberarse para permitir la salida.

#### Scenario: Guarda activa
- **GIVEN** la página `transfer` con datos sin enviar y su guarda registrada
- **WHEN** la persona navega a `home`
- **THEN** el interceptor cancela la navegación y la persona permanece en `transfer`

#### Scenario: Sin datos pendientes
- **GIVEN** la página `transfer` sin datos escritos
- **WHEN** la persona navega a `home`
- **THEN** la navegación continúa

### Requirement: Aviso de navegación interceptada
Al cancelarse una navegación por una guarda, la app SHALL notificarlo mediante el canal privado `__oc_intercepted_navigation` con el destino, y la página protegida MUST reaccionar mostrando el diálogo de confirmación.

#### Scenario: Diálogo al salir
- **GIVEN** una navegación interceptada hacia `home`
- **WHEN** la página recibe el aviso del canal
- **THEN** se muestra el diálogo "¿Salir de la transferencia?"

### Requirement: Diálogo de confirmación
`<cw-confirm-dialog>` SHALL usar un `<dialog>` nativo modal con título, mensaje y dos acciones traducidas ("Seguir aquí" y "Salir"), enfocar por defecto la acción segura "Seguir aquí", cerrarse con Escape (equivalente a seguir) y devolver el foco al elemento previo.

#### Scenario: Seguir en la página
- **WHEN** la persona elige "Seguir aquí" o pulsa Escape
- **THEN** el diálogo se cierra, se mantiene la página y los datos escritos

#### Scenario: Salir
- **WHEN** la persona elige "Salir"
- **THEN** se libera la guarda y se navega al destino original

#### Scenario: Foco inicial
- **WHEN** se abre el diálogo
- **THEN** el foco está en "Seguir aquí"

### Requirement: Botón atrás del navegador
La guarda SHALL aplicar también a la navegación provocada por el botón atrás o adelante del navegador, y tras cancelar la salida la URL MUST corresponder a la página actual.

#### Scenario: Atrás con datos pendientes
- **GIVEN** datos escritos en `transfer`
- **WHEN** la persona pulsa el botón atrás del navegador
- **THEN** aparece el diálogo de confirmación

#### Scenario: Cancelar la salida
- **GIVEN** el diálogo abierto por el botón atrás
- **WHEN** la persona elige "Seguir aquí"
- **THEN** la URL vuelve a `#!/transfer`

### Requirement: Cierre o recarga de la pestaña
Mientras la guarda esté activa, la app SHALL registrar un aviso `beforeunload` del navegador y retirarlo cuando la guarda deje de estar activa.

#### Scenario: Recargar con datos escritos
- **GIVEN** una guarda activa
- **WHEN** la persona intenta recargar la página
- **THEN** el navegador pide confirmación

#### Scenario: Sin guarda
- **GIVEN** que la guarda se liberó
- **WHEN** la persona recarga la página
- **THEN** no se muestra ningún aviso

### Requirement: Interacción con la protección de sesión
La comprobación de sesión SHALL tener prioridad sobre las guardas de salida: si la sesión terminó (cierre o vencimiento), el interceptor MUST permitir salir de la página protegida y descartar la guarda.

#### Scenario: Sesión vencida con datos escritos
- **GIVEN** datos escritos en `transfer` y la sesión vence
- **WHEN** la app redirige a `login`
- **THEN** no aparece el diálogo y la guarda se descarta

### Requirement: Sin intercepción tras completar la acción
Tras completar la acción del flujo (transferencia enviada o reinicio del flujo), la guarda SHALL desactivarse para que las navegaciones posteriores no pidan confirmación.

#### Scenario: Después de transferir
- **GIVEN** una transferencia completada
- **WHEN** la persona navega a `home`
- **THEN** la navegación continúa sin diálogo

### Requirement: Accesibilidad y textos
El diálogo SHALL cumplir contraste AA en ambos temas, ser operable con teclado, anunciarse con su título y sus textos SHALL salir de claves `cw.leave-confirm.*` en `es` y `en`.

#### Scenario: Diálogo en inglés
- **GIVEN** idioma `en`
- **WHEN** se muestra el diálogo
- **THEN** el título y los botones están en inglés
