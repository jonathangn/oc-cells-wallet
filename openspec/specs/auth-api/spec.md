# auth-api Specification

## Purpose
Simular un servicio de autenticación con OTP con reglas realistas (vencimiento, intentos, espera de reenvío y sin enumeración de usuarios) para probar el login completo sin backend real.

## Requirements

### Requirement: Solicitud de código
`POST /api/v1/auth/otp/request` con `{ "document": "<número>" }` SHALL responder 200 con `{ "challengeId", "maskedDestination", "expiresInSeconds", "resendAfterSeconds" }`, donde `maskedDestination` muestra solo los últimos cuatro dígitos del teléfono ficticio.

#### Scenario: Usuario de demostración
- **WHEN** se solicita un código para el documento `1000000001`
- **THEN** responde 200 con un `challengeId` y `maskedDestination` con el patrón "+57 ••• ••• 1234"

### Requirement: Sin enumeración de usuarios
La solicitud de código para un documento inexistente SHALL responder igual que para uno existente (200 y un desafío), y la verificación posterior MUST fallar siempre con el error genérico de código inválido.

#### Scenario: Documento desconocido
- **WHEN** se solicita un código para el documento `9999999999`
- **THEN** responde 200 con la misma forma de respuesta
- **AND** verificar cualquier código para ese desafío responde 401 con `code` "invalid-code"

### Requirement: Validación del documento
La API SHALL rechazar con 400 y `code` "invalid-document" un documento que no tenga exactamente 10 dígitos.

#### Scenario: Documento mal formado
- **WHEN** se solicita un código con el documento "12ab"
- **THEN** responde 400 con `code` "invalid-document"

### Requirement: Verificación del código
`POST /api/v1/auth/otp/verify` con `{ "challengeId", "code" }` SHALL responder 200 con `{ "accessToken", "expiresInSeconds", "user": { "id", "name" } }` cuando el código es el correcto del desafío vigente, y el código de demostración MUST ser `123456`.

#### Scenario: Código correcto
- **GIVEN** un desafío vigente del usuario de demostración
- **WHEN** se verifica el código "123456"
- **THEN** responde 200 con un token opaco ficticio y el nombre del usuario

### Requirement: Código incorrecto e intentos
Un código incorrecto SHALL responder 401 con `code` "invalid-code" y `attemptsLeft`; al tercer fallo consecutivo del desafío SHALL responder 429 con `code` "too-many-attempts" y `retryAfterSeconds`, y el desafío MUST quedar bloqueado.

#### Scenario: Primer fallo
- **WHEN** se verifica el código "000000" en un desafío nuevo
- **THEN** responde 401 con `code` "invalid-code" y `attemptsLeft` 2

#### Scenario: Tercer fallo
- **GIVEN** dos intentos fallidos previos
- **WHEN** se verifica otro código incorrecto
- **THEN** responde 429 con `code` "too-many-attempts" y `retryAfterSeconds`

#### Scenario: Desafío bloqueado
- **GIVEN** un desafío bloqueado
- **WHEN** se verifica incluso el código correcto
- **THEN** responde 429 con `code` "too-many-attempts"

### Requirement: Vencimiento del código
Un desafío SHALL vencer tras `expiresInSeconds` (120 por defecto, configurable) y verificar un desafío vencido MUST responder 410 con `code` "code-expired".

#### Scenario: Código vencido
- **GIVEN** un desafío con vencimiento de 1 segundo configurado para la prueba
- **WHEN** se verifica el código correcto tras 2 segundos
- **THEN** responde 410 con `code` "code-expired"

### Requirement: Reenvío de código
`POST /api/v1/auth/otp/resend` con `{ "challengeId" }` SHALL generar un desafío nuevo que invalida el anterior y responder como la solicitud, pero MUST responder 429 con `code` "resend-too-soon" y `retryAfterSeconds` si no han pasado `resendAfterSeconds` (30 por defecto, configurable).

#### Scenario: Reenvío demasiado pronto
- **WHEN** se reenvía el código 5 segundos después de la solicitud
- **THEN** responde 429 con `code` "resend-too-soon" y `retryAfterSeconds` de 25 aproximadamente

#### Scenario: Reenvío permitido
- **GIVEN** que pasó el tiempo de espera
- **WHEN** se reenvía el código
- **THEN** responde 200 con un `challengeId` nuevo y el anterior deja de ser válido

### Requirement: Cierre de sesión
`POST /api/v1/auth/logout` con el token SHALL invalidar el token en el simulador y responder 204.

#### Scenario: Token invalidado
- **GIVEN** un token emitido por la verificación
- **WHEN** se llama a `logout` y luego a cualquier recurso protegido con ese token
- **THEN** el recurso responde 401 con `code` "unauthorized"

### Requirement: Recursos protegidos
Los recursos del simulador que requieren sesión SHALL responder 401 con `code` "unauthorized" sin un token válido, y MUST NOT devolver datos.

#### Scenario: Sin token
- **WHEN** se solicita un recurso protegido sin encabezado de autorización
- **THEN** responde 401 con `code` "unauthorized"

### Requirement: Escenarios y tiempos configurables
Las reglas de tiempo (vencimiento, espera de reenvío, duración del bloqueo, vigencia de la sesión) SHALL poder configurarse por escenario de simulación, y el escenario "server-error" MUST hacer fallar con 500 las solicitudes de autenticación.

#### Scenario: Escenario de error
- **GIVEN** la app abierta con `?mock=server-error`
- **WHEN** se solicita un código
- **THEN** responde 500

### Requirement: Datos ficticios y código de demostración documentados
El usuario de demostración (documento `1000000001`, nombre ficticio, teléfono ficticio) y el código `123456` SHALL estar documentados en el README y MUST NO corresponder a datos reales.

#### Scenario: Documentación
- **WHEN** se lee la sección de demostración del README
- **THEN** aparecen el documento y el código de demostración y la aclaración de que son ficticios
