# user-session Specification

## Purpose
Gestionar la sesión de la persona, proteger las páginas privadas con el interceptor de Open Cells y ofrecer cierre de sesión, de modo que ningún dato privado sea accesible sin autenticación.

## Requirements

### Requirement: Estado de sesión
La app SHALL mantener un estado de sesión con `authenticated`, `user` (`id`, `name`) y `expiresAt`, publicarlo en el canal `ch-session` y permitir que las páginas lo consuman, incluso si se suscriben después de la publicación.

#### Scenario: Sesión iniciada
- **WHEN** la verificación del OTP tiene éxito
- **THEN** el canal `ch-session` publica `authenticated` verdadero y el nombre de la persona

#### Scenario: Suscripción tardía
- **GIVEN** una sesión ya iniciada
- **WHEN** una página se suscribe a `ch-session`
- **THEN** recibe el estado actual

### Requirement: Persistencia por pestaña
La sesión SHALL guardarse en el almacenamiento de sesión de la pestaña y restaurarse al recargar, y MUST NOT guardarse en almacenamiento persistente ni conservar el código OTP; si el almacenamiento falla, la sesión MUST mantenerse en memoria durante la visita.

#### Scenario: Recarga de la página
- **GIVEN** una sesión iniciada
- **WHEN** se recarga la página
- **THEN** la sesión se restaura sin pedir el código de nuevo

#### Scenario: Nueva pestaña
- **GIVEN** una sesión iniciada en una pestaña
- **WHEN** se abre la app en otra pestaña
- **THEN** la otra pestaña no tiene sesión

### Requirement: Protección de rutas con el interceptor
La app SHALL registrar un interceptor en `startApp` que redirija a `login` toda navegación a una página privada sin sesión vigente, dejando públicas solo `login` y `not-found`, y que redirija a `home` a una persona con sesión que intente abrir `login`.

#### Scenario: Acceso directo sin sesión
- **GIVEN** una persona sin sesión
- **WHEN** abre `#!/` directamente
- **THEN** se muestra `login` y la URL es `#!/login`

#### Scenario: Login con sesión
- **GIVEN** una persona con sesión
- **WHEN** navega a `login`
- **THEN** se muestra `home`

#### Scenario: Navegación con el botón atrás
- **GIVEN** una persona que cerró sesión
- **WHEN** pulsa el botón atrás del navegador
- **THEN** se muestra `login` y no la página privada anterior

### Requirement: Regreso a la página solicitada
Al redirigir a `login`, la app SHALL conservar la ruta de destino (ruta interna con sus parámetros, por ejemplo `/accounts/abc`) en el parámetro `redirect`, y tras autenticarse SHALL llevar a ese destino solo si coincide con una ruta privada registrada; en otro caso, a `home`.

#### Scenario: Destino conservado
- **GIVEN** una persona sin sesión que abre una página privada
- **WHEN** completa el login
- **THEN** llega a esa página privada

#### Scenario: Destino con parámetros
- **GIVEN** una persona sin sesión que abre `#!/accounts/abc`
- **WHEN** completa el login
- **THEN** llega a `#!/accounts/abc`

#### Scenario: Destino inválido
- **GIVEN** la URL `#!/login?redirect=https://evil.example`
- **WHEN** la persona completa el login
- **THEN** llega a `home` y no se navega a ningún destino externo

### Requirement: Vencimiento de la sesión
La sesión SHALL vencer a los `expiresInSeconds` emitidos por la API (900 por defecto en la simulación) y, al vencer, la app MUST limpiar la sesión, redirigir a `login` y mostrar el aviso traducido `cw.session.expired`, y el vencimiento MUST comprobarse también en cada navegación.

#### Scenario: Sesión vencida mientras se navega
- **GIVEN** una sesión vencida
- **WHEN** la persona navega a una página privada
- **THEN** se muestra `login` con el aviso de sesión vencida

#### Scenario: Sesión vencida en pantalla
- **GIVEN** una sesión que vence mientras la persona está en una página privada
- **WHEN** se cumple el tiempo
- **THEN** se muestra `login` con el aviso de sesión vencida

### Requirement: Cierre de sesión
El cierre de sesión SHALL llamar a la API, limpiar el estado de sesión, el almacenamiento de sesión y los datos en memoria de los data managers, publicar el estado no autenticado y llevar a `login`, y MUST completarse localmente aunque la llamada a la API falle.

#### Scenario: Cierre normal
- **GIVEN** una sesión iniciada
- **WHEN** la persona activa "Cerrar sesión"
- **THEN** se muestra `login`, `ch-session` publica `authenticated` falso y no quedan datos privados en memoria

#### Scenario: Fallo de red al cerrar sesión
- **GIVEN** que la API de cierre de sesión falla
- **WHEN** la persona activa "Cerrar sesión"
- **THEN** la sesión se cierra localmente y se muestra `login`

### Requirement: Datos privados fuera del DOM al salir
Al cerrar sesión o vencer la sesión, las páginas privadas SHALL retirarse del DOM de modo que su contenido no quede accesible ni oculto en la página.

#### Scenario: DOM tras cerrar sesión
- **WHEN** la persona cierra sesión
- **THEN** `#app-content` no contiene el contenido de ninguna página privada

### Requirement: Controles de sesión en el encabezado
El encabezado SHALL mostrar, solo con sesión, el nombre de la persona y un botón "Cerrar sesión" con nombre accesible traducido, y MUST ocultarlos sin sesión.

#### Scenario: Con sesión
- **GIVEN** una sesión iniciada
- **WHEN** se muestra el encabezado
- **THEN** aparecen el nombre y el botón de cerrar sesión

#### Scenario: Sin sesión
- **WHEN** se muestra el encabezado en `login`
- **THEN** no aparecen el nombre ni el botón de cerrar sesión

### Requirement: Página home privada
La página `home` SHALL ser privada y mostrar un saludo traducido con el nombre de la persona y un estado de carga mientras se restaura la sesión.

#### Scenario: Saludo
- **GIVEN** una sesión de "Ana Pérez"
- **WHEN** se muestra `home` en español
- **THEN** el título contiene "Ana Pérez"

### Requirement: Mensajes i18n de la sesión
La app SHALL definir en `es` y `en` las claves `cw.session.expired`, `cw.session.logout`, `cw.session.logout-done`, `cw.session.greeting` (con `{name}`) y `cw.session.restoring`.

#### Scenario: Aviso en inglés
- **GIVEN** idioma `en` y una sesión vencida
- **WHEN** se muestra `login`
- **THEN** el aviso está en inglés
