# app-shell Specification

## Purpose
Arrancar la SPA con Open Cells y ofrecer una estructura de páginas accesible, con enrutado por hash, páginas base y configuración propia, sobre la que se construyen los flujos de la app.

## Requirements

### Requirement: Arranque de la aplicación
La app SHALL iniciarse con `startApp` indicando `mainNode` y `routes`, y renderizar las páginas dentro del elemento `<main id="app-content">`, sin que el encabezado de la app forme parte del contenedor de páginas.

#### Scenario: Carga inicial
- **WHEN** una persona abre la ruta raíz de la app
- **THEN** la página `home` se renderiza dentro de `#app-content`
- **AND** no hay errores en la consola del navegador

### Requirement: Rutas por hash
La app SHALL usar enrutado por hash (`#!/ruta`) con las rutas `/` (página `home`) y `/not-found` (página de ruta inválida con `notFound: true`), cargando cada página con importación dinámica.

#### Scenario: Ruta inexistente
- **WHEN** la persona abre `#!/no-existe`
- **THEN** se muestra la página `not-found` con un enlace para volver al inicio

#### Scenario: Navegación programática
- **WHEN** una página llama a `navigate('home')`
- **THEN** la URL cambia a `#!/` y se muestra la página `home`

### Requirement: Estados de cada página base
Cada página SHALL definir su comportamiento de carga, vacío y error, y la página `home` MUST mostrar un título principal, un texto de bienvenida traducido y un indicador de la versión de la app.

#### Scenario: Página home
- **WHEN** se muestra `home`
- **THEN** existe exactamente un encabezado de nivel 1 con el título traducido de la página

#### Scenario: Fallo al cargar una página
- **GIVEN** que la importación dinámica de una página falla
- **WHEN** la persona navega a esa página
- **THEN** se muestra un mensaje de error traducido con un botón para reintentar

### Requirement: Foco y título al cambiar de página
Al entrar en una página, la app SHALL actualizar `document.title` con el título traducido de la página y SHALL mover el foco al encabezado de nivel 1, de modo que el cambio se anuncie a tecnologías de asistencia.

#### Scenario: Cambio de página
- **WHEN** la persona navega de `home` a `not-found`
- **THEN** `document.title` contiene el título de `not-found`
- **AND** el foco está en el encabezado de nivel 1 de la página

### Requirement: Estructura accesible del documento
El documento SHALL incluir un enlace de salto al contenido, landmarks `header` y `main`, el atributo `lang` en `<html>` y un diseño responsive mobile first sin desplazamiento horizontal desde 320 px.

#### Scenario: Enlace de salto
- **WHEN** la persona pulsa Tab por primera vez
- **THEN** el primer elemento enfocable es el enlace "Saltar al contenido" y al activarlo el foco pasa a `#app-content`

#### Scenario: Ancho móvil
- **GIVEN** un viewport de 320 px de ancho
- **WHEN** se muestra cualquier página base
- **THEN** no hay desplazamiento horizontal

### Requirement: Configuración de la aplicación
La app SHALL centralizar su configuración en `appConfig` (idioma por defecto, formato regional `es-CO`/COP, URL base de la API, escenarios de simulación), accesible mediante `getConfig`, y MUST aplicar el formato regional a los componentes de fin-elements.

#### Scenario: Formato regional
- **WHEN** un componente de fin-elements formatea un monto sin propiedades de locale
- **THEN** usa `es-CO` y COP según la configuración de la app

### Requirement: Comunicación entre páginas por canales
La app SHALL usar canales de Open Cells para el estado compartido y MUST NOT usar variables globales; los canales de la app llevan el prefijo `ch-`.

#### Scenario: Canal de preferencias
- **WHEN** la persona cambia el tema
- **THEN** el nuevo valor se publica en el canal `ch-preferences` y las páginas suscritas lo reciben, incluso si se suscriben después de la publicación

### Requirement: Versión visible
La app SHALL mostrar su versión (tomada de `package.json` en el build) en el pie de la página `home`.

#### Scenario: Versión
- **WHEN** se muestra `home`
- **THEN** el pie muestra la versión del paquete
