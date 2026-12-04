# accounts-dashboard Specification

## Purpose

Mostrar al entrar las cuentas de la persona con sus datos sensibles protegidos y los movimientos recientes de la cuenta elegida, con estados claros de carga, vacío y error.

## Requirements

### Requirement: Ruta y estructura
El dashboard SHALL mostrarse en la ruta privada `home` (`#!/`), con un único `h1` "Mis cuentas", el saludo con el nombre de la persona, una sección de cuentas y una sección de movimientos recientes, cada una con su encabezado de nivel 2.

#### Scenario: Entrada al dashboard
- **GIVEN** una sesión de "Ana Pérez"
- **WHEN** se muestra `home`
- **THEN** hay un `h1` "Mis cuentas", el saludo con el nombre y las dos secciones con sus encabezados

### Requirement: Tarjetas de cuenta con datos protegidos
El dashboard SHALL mostrar una `fin-account-card` por cuenta, con el saldo oculto y el número enmascarado por defecto, y MUST NOT incluir en el DOM saldos ni números completos mientras estén ocultos.

#### Scenario: Estado inicial
- **WHEN** se carga el dashboard
- **THEN** cada tarjeta muestra el número enmascarado y el saldo oculto
- **AND** el DOM no contiene ningún saldo ni número de cuenta completo

#### Scenario: Revelar un saldo
- **WHEN** la persona activa "Mostrar saldo" en una tarjeta
- **THEN** solo el saldo de esa tarjeta se muestra, formateado en COP

### Requirement: Selección de cuenta
Las tarjetas SHALL ser seleccionables con exclusividad controlada por la página: al seleccionar una se deselecciona la anterior, activar la ya seleccionada MUST mantenerla seleccionada, y debe haber siempre una cuenta seleccionada cuando existan cuentas.

#### Scenario: Cuenta preseleccionada
- **WHEN** se cargan las cuentas por primera vez
- **THEN** la primera cuenta está seleccionada y sus movimientos se muestran

#### Scenario: Cambiar de cuenta
- **GIVEN** la cuenta de ahorros seleccionada
- **WHEN** la persona selecciona la tarjeta de crédito
- **THEN** solo esa tarjeta queda seleccionada y la lista muestra sus movimientos

#### Scenario: Reactivar la seleccionada
- **WHEN** la persona activa la tarjeta ya seleccionada
- **THEN** sigue seleccionada

### Requirement: Recordar la cuenta seleccionada
El dashboard SHALL publicar la cuenta seleccionada en el canal `ch-selected-account` (`{ accountId }`) y restaurarla al volver si sigue existiendo, de modo que otras páginas puedan reutilizarla.

#### Scenario: Volver al dashboard
- **GIVEN** la cuenta corriente seleccionada y la persona navega a otra página
- **WHEN** vuelve al dashboard
- **THEN** la cuenta corriente sigue seleccionada

#### Scenario: Cuenta ya inexistente
- **GIVEN** un `accountId` guardado que ya no existe en la lista
- **WHEN** se carga el dashboard
- **THEN** se selecciona la primera cuenta

### Requirement: Movimientos recientes
Para la cuenta seleccionada, el dashboard SHALL mostrar un `fin-transaction-list` con los 5 movimientos más recientes y un enlace "Ver todos los movimientos" hacia `account-detail`, y la selección de un movimiento MUST abrir su detalle.

#### Scenario: Lista recientes
- **WHEN** hay una cuenta seleccionada con movimientos
- **THEN** se muestran como máximo 5 movimientos agrupados por día y el enlace a todos los movimientos

#### Scenario: Abrir detalle
- **WHEN** la persona activa un movimiento de la lista
- **THEN** se abre el diálogo de detalle de ese movimiento

### Requirement: Estado de carga
Mientras se cargan las cuentas, el dashboard SHALL mostrar tres tarjetas en estado `loading` y la sección de movimientos en carga, y MUST anunciar la carga con una región `role="status"`.

#### Scenario: Cargando
- **GIVEN** la app abierta con `?mock=slow`
- **WHEN** se entra al dashboard
- **THEN** se ven tarjetas de esqueleto y un anuncio de carga, sin saldos ni números

### Requirement: Estado vacío
Sin cuentas, el dashboard SHALL mostrar un mensaje traducido de que no hay cuentas y no mostrar la sección de movimientos.

#### Scenario: Sin cuentas
- **GIVEN** la app abierta con `?mock=empty`
- **WHEN** se entra al dashboard
- **THEN** se muestra "Aún no tienes cuentas" y no hay lista de movimientos

### Requirement: Error al cargar las cuentas
Si falla la carga de cuentas, el dashboard SHALL mostrar un `fin-alert` de error con un botón "Reintentar" que vuelva a solicitarlas, sin mostrar datos obsoletos.

#### Scenario: Error del servidor
- **GIVEN** la app abierta con `?mock=server-error`
- **WHEN** se entra al dashboard
- **THEN** se muestra el error con "Reintentar"

#### Scenario: Reintento exitoso
- **GIVEN** un error previo y la API recuperada
- **WHEN** la persona activa "Reintentar"
- **THEN** se muestran las cuentas

### Requirement: Error al cargar movimientos
Si fallan solo los movimientos, el dashboard SHALL mantener las tarjetas y mostrar el error en la lista (`error` de `fin-transaction-list`) con reintento (`fin-retry`) que solicite únicamente los movimientos.

#### Scenario: Fallo parcial
- **GIVEN** que falla la solicitud de movimientos de una cuenta
- **WHEN** se selecciona esa cuenta
- **THEN** las tarjetas siguen visibles y la lista muestra el error con reintento

### Requirement: Última solicitud gana
Si la persona cambia de cuenta mientras se cargan movimientos, el dashboard SHALL mostrar solo los movimientos de la última cuenta seleccionada y descartar las respuestas tardías.

#### Scenario: Cambio rápido de cuenta
- **GIVEN** una solicitud en curso para la cuenta A
- **WHEN** la persona selecciona la cuenta B antes de que termine
- **THEN** la lista muestra los movimientos de B aunque la respuesta de A llegue después

### Requirement: Anuncio del cambio de cuenta
Al cambiar la cuenta seleccionada, el dashboard SHALL anunciar en una región `aria-live` el mensaje traducido con el nombre de la cuenta ("Mostrando movimientos de {name}").

#### Scenario: Anuncio
- **WHEN** la persona selecciona otra cuenta
- **THEN** se anuncia "Mostrando movimientos de" seguido del nombre de la cuenta

### Requirement: Datos al volver al dashboard
Al entrar de nuevo al dashboard, la página SHALL solicitar los datos otra vez (respetando la caché de los data managers y su invalidación) para reflejar cambios hechos en otras páginas.

#### Scenario: Después de invalidar
- **GIVEN** que otra página invalidó la caché de cuentas
- **WHEN** la persona vuelve al dashboard
- **THEN** se muestran los saldos actualizados

### Requirement: Cancelación al salir
Al abandonar el dashboard, la página SHALL cancelar las solicitudes en curso.

#### Scenario: Salir durante la carga
- **WHEN** la persona navega a otra página mientras se cargan los datos
- **THEN** las solicitudes se cancelan sin errores en la consola

### Requirement: Diseño responsive y accesible
El dashboard SHALL apilar las tarjetas en una columna en móvil y distribuirlas en cuadrícula desde 720 px, cumplir contraste AA en ambos temas, conservar el orden de foco lógico (tarjetas, luego movimientos) y MUST NOT producir desplazamiento horizontal desde 320 px.

#### Scenario: Ancho móvil
- **GIVEN** un viewport de 320 px
- **WHEN** se muestra el dashboard con datos
- **THEN** no hay desplazamiento horizontal y los montos no se truncan

### Requirement: Versión visible y textos traducidos
El dashboard SHALL mantener el indicador de versión en su pie y todos sus textos SHALL salir de claves `cw.accounts.*` en `es` y `en`.

#### Scenario: Dashboard en inglés
- **GIVEN** idioma `en`
- **WHEN** se muestra el dashboard
- **THEN** los títulos, el saludo, los estados y los anuncios están en inglés
