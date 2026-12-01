# app-preferences Specification

## Purpose
Permitir elegir tema (claro, oscuro, sistema) e idioma (es, en), recordarlos entre visitas y aplicarlos a toda la app y a los componentes de fin-elements sin parpadeo ni textos sin traducir.

## Requirements

### Requirement: Selector de tema
El encabezado SHALL ofrecer un control para elegir tema "claro", "oscuro" o "sistema" (por defecto), con nombre accesible traducido y el valor actual indicado.

#### Scenario: Elegir tema oscuro
- **WHEN** la persona elige "oscuro"
- **THEN** `<html>` recibe `data-fin-theme="dark"` y los tokens de fin-elements adoptan el tema oscuro

#### Scenario: Tema sistema
- **GIVEN** la preferencia "sistema" y un navegador con preferencia de color oscura
- **WHEN** se carga la app
- **THEN** `<html>` no tiene `data-fin-theme` y la app usa el tema oscuro por `prefers-color-scheme`

### Requirement: Sin parpadeo de tema
La app SHALL aplicar el tema guardado antes del primer pintado, con un script inline en `index.html`, de modo que no se vea un cambio de tema al cargar.

#### Scenario: Recarga con tema oscuro guardado
- **GIVEN** la preferencia "oscuro" guardada
- **WHEN** se recarga la página
- **THEN** `data-fin-theme="dark"` está presente antes de que se ejecute el módulo principal

### Requirement: Selector de idioma
El encabezado SHALL ofrecer un control para elegir español o inglés; al cambiarlo, `<html lang>` MUST actualizarse y todos los textos de la app y de fin-elements se muestran en el nuevo idioma sin recargar.

#### Scenario: Cambiar a inglés
- **WHEN** la persona elige "English"
- **THEN** `<html lang>` es "en", el título y el texto de bienvenida de `home` están en inglés y los controles de fin-elements usan sus mensajes en inglés

### Requirement: Idioma inicial
El idioma inicial SHALL ser el guardado; si no hay, el idioma base de `navigator.language` si es es o en; en otro caso, español.

#### Scenario: Navegador en francés
- **GIVEN** un navegador con idioma `fr-FR` y sin preferencia guardada
- **WHEN** se carga la app
- **THEN** el idioma es español

#### Scenario: Navegador en inglés de EE. UU.
- **GIVEN** un navegador con idioma `en-US` y sin preferencia guardada
- **WHEN** se carga la app
- **THEN** el idioma es inglés

### Requirement: Persistencia con tolerancia a fallos
Las preferencias SHALL guardarse en el almacenamiento local, y si el almacenamiento no está disponible (modo privado o bloqueado) la app MUST funcionar con los valores en memoria sin errores.

#### Scenario: Almacenamiento bloqueado
- **GIVEN** que el acceso a `localStorage` lanza una excepción
- **WHEN** la persona cambia el tema
- **THEN** el tema se aplica durante la sesión y no se muestra ningún error

### Requirement: Catálogo de textos único
El build SHALL generar un único `locales.json` que combine los textos de la app (claves `cw.*`) y los de fin-elements (claves `fin-elements.*`) para `es` y `en`, y una prueba MUST verificar que ambos idiomas tienen las mismas claves.

#### Scenario: Paridad de claves
- **WHEN** se ejecuta la prueba de paridad
- **THEN** falla si una clave existe en un idioma y no en el otro

#### Scenario: Clave ausente
- **WHEN** un componente solicita una clave inexistente
- **THEN** usa el texto de respaldo y registra una advertencia en modo desarrollo

### Requirement: Recursos de idioma propiedad de la app
La app SHALL configurar la URL de los recursos de idioma y su carga con `@open-cells/localize` antes de renderizar las páginas, y MUST mostrar un estado de carga accesible hasta que estén disponibles.

#### Scenario: Recursos disponibles
- **WHEN** la app termina de cargar los recursos
- **THEN** la página `home` se muestra con textos traducidos

#### Scenario: Error al cargar recursos
- **GIVEN** que la carga de `locales.json` falla
- **WHEN** se inicia la app
- **THEN** se muestran los textos de respaldo en español y un aviso discreto de error

### Requirement: Accesibilidad de los controles
Los selectores de tema e idioma SHALL ser operables con teclado, tener foco visible, cumplir contraste AA en ambos temas y anunciar el cambio aplicado.

#### Scenario: Anuncio del cambio
- **WHEN** la persona cambia el idioma con el teclado
- **THEN** una región `aria-live` anuncia el nuevo idioma
