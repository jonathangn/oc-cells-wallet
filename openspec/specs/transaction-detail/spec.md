# transaction-detail Specification

## Purpose

Mostrar el detalle de un movimiento en un diálogo modal accesible que devuelve el foco a donde estaba al cerrarse.

## Requirements

### Requirement: API pública de cw-transaction-detail
`<cw-transaction-detail>` SHALL exponer el método `open(transaction, options)`, la propiedad `currency`/`locale` heredada de la configuración, la CSS part `dialog` y el evento `cw-transaction-detail-close`, y MUST usar un `<dialog>` nativo mostrado con `showModal()`.

#### Scenario: Apertura
- **WHEN** se llama a `open` con un movimiento
- **THEN** el diálogo se muestra como modal y el resto de la página queda inerte

### Requirement: Contenido del detalle
El diálogo SHALL mostrar descripción, monto formateado con signo, tipo (ingreso o egreso), fecha y hora largas, estado, categoría traducida y número de referencia, y MUST NOT mostrar el número de cuenta completo.

#### Scenario: Egreso completado
- **GIVEN** un egreso de "-85000" en la categoría "groceries" con estado "completed" e idioma `es`
- **WHEN** se abre el detalle
- **THEN** muestra el monto negativo formateado en COP, "Egreso", la categoría "Supermercado" y la referencia

### Requirement: Nombre accesible y encabezado
El diálogo SHALL tener un título visible referenciado por `aria-labelledby` y un botón de cerrar con nombre accesible traducido.

#### Scenario: Nombre accesible
- **WHEN** un lector de pantalla enfoca el diálogo
- **THEN** anuncia el título del movimiento y el rol de diálogo

### Requirement: Cierre y foco
El diálogo SHALL cerrarse con el botón, con Escape y al hacer clic fuera, y al cerrarse el foco MUST volver al elemento que estaba enfocado al abrirlo.

#### Scenario: Cerrar con Escape
- **GIVEN** un diálogo abierto desde una fila de movimientos
- **WHEN** la persona pulsa Escape
- **THEN** el diálogo se cierra, se emite `cw-transaction-detail-close` y el foco vuelve a esa fila

#### Scenario: Trampa de foco
- **WHEN** la persona pulsa Tab repetidamente dentro del diálogo
- **THEN** el foco permanece dentro del diálogo

### Requirement: Apariencia tematizable y responsive
El diálogo SHALL usar solo tokens de fin-elements, cumplir contraste AA en tema claro y oscuro, ocupar el ancho completo con margen en móvil y no producir desplazamiento horizontal desde 320 px.

#### Scenario: Tema oscuro
- **GIVEN** `data-fin-theme="dark"`
- **WHEN** se abre el diálogo
- **THEN** los pares de texto/fondo cumplen contraste de al menos 4.5:1

### Requirement: Textos traducidos
El diálogo SHALL obtener sus textos de claves `cw.transaction-detail.*` y las categorías de claves `cw.category.*` en `es` y `en`, y MUST usar un respaldo legible para una categoría desconocida.

#### Scenario: Categoría desconocida
- **WHEN** el movimiento tiene una categoría sin traducción
- **THEN** se muestra el texto de respaldo "Otros" (o "Other" en inglés)
