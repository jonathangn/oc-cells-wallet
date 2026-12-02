# otp-login Specification

## Purpose
Permitir a una persona entrar a la app verificando su documento con un código de un solo uso, con mensajes claros ante errores y accesibilidad completa por teclado y lector de pantalla.

## Requirements

### Requirement: Ruta y estructura de la página
La app SHALL ofrecer la página pública `login` en `#!/login`, con un único `h1`, el formulario dentro de `<main>`, y MUST mostrar el título traducido de la fase actual.

#### Scenario: Apertura de la página
- **WHEN** una persona sin sesión abre `#!/login`
- **THEN** se muestra la fase de documento con el título "Ingresa a tu cuenta"

### Requirement: Fase de documento
La fase de documento SHALL mostrar un `fin-input` numérico con label traducido, validación de 10 dígitos y un botón de continuar, y MUST validar al enviar sin llamar a la API si el documento no es válido.

#### Scenario: Documento válido
- **GIVEN** el documento `1000000001`
- **WHEN** la persona activa "Continuar"
- **THEN** el botón muestra el estado de carga y se solicita el código

#### Scenario: Documento inválido
- **GIVEN** el documento "12ab"
- **WHEN** la persona activa "Continuar"
- **THEN** se muestra el error del campo y no se llama a la API
- **AND** el foco va al campo

#### Scenario: Envío con Enter
- **GIVEN** un documento válido
- **WHEN** la persona pulsa Enter en el campo
- **THEN** se solicita el código igual que al activar el botón

### Requirement: Fase de código
Tras solicitar el código, la página SHALL cambiar a la fase de código mostrando el destino enmascarado, un `fin-otp-input` de 6 dígitos con el foco, y un botón para cambiar de documento, y MUST anunciar el cambio de fase a tecnologías de asistencia.

#### Scenario: Cambio de fase
- **WHEN** la solicitud del código tiene éxito
- **THEN** el título pasa a "Verifica tu identidad", se muestra "Enviamos un código a +57 ••• ••• 1234" y el foco está en el campo del código

#### Scenario: Volver al documento
- **GIVEN** la fase de código
- **WHEN** la persona activa "Cambiar documento"
- **THEN** vuelve la fase de documento con el valor anterior y el código se descarta

### Requirement: Verificación automática al completar
La página SHALL verificar el código al completarse los 6 dígitos (`fin-complete`), sin requerir otro botón, y MUST impedir envíos duplicados mientras la verificación está en curso.

#### Scenario: Código correcto
- **GIVEN** la fase de código del usuario de demostración
- **WHEN** la persona escribe "123456"
- **THEN** se inicia la sesión y se muestra la página de destino

#### Scenario: Pegar el código
- **WHEN** la persona pega "Tu código es 123456"
- **THEN** se verifica una sola vez

### Requirement: Código incorrecto
Ante `invalid-code`, la página SHALL mostrar un error traducido con los intentos restantes, vaciar el campo con `clear()` y devolver el foco al campo, y MUST NOT revelar si el documento existe.

#### Scenario: Primer error
- **WHEN** la persona escribe "000000"
- **THEN** se muestra "Código incorrecto. Te quedan 2 intentos" y el campo queda vacío con el foco
- **AND** el error se anuncia con rol de alerta

### Requirement: Bloqueo por demasiados intentos
Ante `too-many-attempts`, la página SHALL deshabilitar el campo, mostrar el tiempo de espera restante traducido y habilitar de nuevo el acceso al terminar la espera pidiendo un código nuevo.

#### Scenario: Tercer error
- **GIVEN** dos errores previos
- **WHEN** la persona escribe otro código incorrecto
- **THEN** el campo se deshabilita y se muestra el mensaje de bloqueo con el tiempo restante

#### Scenario: Fin del bloqueo
- **GIVEN** un bloqueo con `retryAfterSeconds` cumplido
- **WHEN** termina la espera
- **THEN** se ofrece volver a pedir un código

### Requirement: Código vencido
Ante `code-expired`, la página SHALL mostrar el mensaje de vencimiento y ofrecer "Enviar un código nuevo" sin perder el documento.

#### Scenario: Vencimiento
- **GIVEN** un código vencido
- **WHEN** la persona intenta verificarlo
- **THEN** se muestra el mensaje de vencimiento con la opción de enviar un código nuevo

### Requirement: Reenvío con espera
La fase de código SHALL ofrecer "Reenviar código" deshabilitado durante `resendAfterSeconds` con una cuenta regresiva, y al activarlo SHALL pedir un desafío nuevo, vaciar el campo y reiniciar la espera.

#### Scenario: Espera de reenvío
- **WHEN** se muestra la fase de código
- **THEN** el botón de reenviar está deshabilitado y muestra el tiempo restante

#### Scenario: Reenvío disponible
- **GIVEN** que terminó la espera
- **WHEN** la persona activa "Reenviar código"
- **THEN** se pide un desafío nuevo y el campo queda vacío y enfocado

### Requirement: Cuenta regresiva accesible
La cuenta regresiva SHALL actualizarse visualmente cada segundo y anunciarse a lectores de pantalla solo al iniciar y al terminar, sin anunciar cada segundo.

#### Scenario: Anuncios espaciados
- **WHEN** corre la cuenta regresiva de reenvío
- **THEN** la región `aria-live` recibe un anuncio al iniciar y otro al habilitarse el reenvío, y ninguno intermedio

### Requirement: Errores de red y del servidor
Ante `network-error`, `timeout` o `server-error`, la página SHALL mostrar un `fin-alert` de error con un botón de reintentar la acción fallida y conservar los datos ya escritos.

#### Scenario: Error del servidor al solicitar el código
- **GIVEN** la app con `?mock=server-error`
- **WHEN** la persona continúa con un documento válido
- **THEN** se muestra el error con "Reintentar" y el documento sigue en el campo

### Requirement: Datos sensibles
La página MUST NOT registrar el código ni el documento en consola, MUST NOT almacenar el código en ningún almacenamiento y SHALL marcar el campo del código con `autocomplete="one-time-code"` y el documento con `autocomplete="username"`.

#### Scenario: Sin rastros del código
- **WHEN** la persona completa el login
- **THEN** ni `localStorage` ni `sessionStorage` contienen el código

### Requirement: Aviso de demostración
En modo demostración (`appConfig.demoMode`) la página SHALL mostrar un `fin-alert` informativo traducido con el documento y el código de prueba, y MUST ocultarlo cuando el modo demostración está desactivado.

#### Scenario: Modo demostración
- **WHEN** se muestra `login` en modo demostración
- **THEN** aparece el aviso con el documento y el código de prueba

### Requirement: Foco y anuncios al cambiar de fase
Al cambiar de fase o mostrar un error, la página SHALL gestionar el foco (campo del código al entrar en la fase de código; campo con error tras validar) y anunciar el resultado en una región `aria-live`.

#### Scenario: Navegación solo con teclado
- **WHEN** una persona completa el login usando solo el teclado
- **THEN** puede hacerlo sin usar el puntero y el foco nunca se pierde en `body`

### Requirement: Idioma y tema
Todos los textos de la página SHALL salir de claves `cw.login.*` en `es` y `en`, cumplir contraste AA en ambos temas y adaptarse a 320 px sin desplazamiento horizontal.

#### Scenario: Login en inglés
- **GIVEN** idioma `en`
- **WHEN** se muestra `login`
- **THEN** el título, las etiquetas y los mensajes de error están en inglés

### Requirement: Escenarios BDD ejecutables
Los flujos críticos del login SHALL estar escritos como escenarios Gherkin en `cypress/e2e/features/login.feature` y cubrir: acceso correcto, código incorrecto, bloqueo, código vencido con reenvío, protección de ruta con regreso, cierre de sesión y acceso solo con teclado.

#### Scenario: Cobertura de escenarios
- **WHEN** se ejecuta `pnpm run e2e`
- **THEN** corren y pasan los siete escenarios de `login.feature`
