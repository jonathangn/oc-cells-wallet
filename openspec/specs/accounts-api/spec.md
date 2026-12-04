# accounts-api Specification

## Purpose

Simular los servicios de cuentas y movimientos con datos ficticios coherentes y exponerlos a la app mediante data managers que ocultan el formato HTTP y permiten invalidar su caché.

## Requirements

### Requirement: Listado de cuentas
`GET /api/v1/accounts` SHALL responder 200 con la lista de cuentas de la persona autenticada, cada una con `id`, `name`, `type` ("savings", "checking", "credit-card"), `number`, `balance` (cadena decimal) y `currency`, y MUST responder 401 `unauthorized` sin token válido.

#### Scenario: Usuario de demostración
- **GIVEN** una sesión del usuario de demostración
- **WHEN** se solicita el listado de cuentas
- **THEN** responde 200 con tres cuentas: de ahorros, corriente y tarjeta de crédito, todas en COP

#### Scenario: Sin sesión
- **WHEN** se solicita el listado sin token
- **THEN** responde 401 con `code` "unauthorized" y sin datos

### Requirement: Detalle de cuenta
`GET /api/v1/accounts/:id` SHALL responder 200 con la cuenta, y 404 con `code` "not-found" si el identificador no existe o no pertenece a la persona autenticada.

#### Scenario: Cuenta inexistente
- **WHEN** se solicita `/api/v1/accounts/no-existe`
- **THEN** responde 404 con `code` "not-found"

### Requirement: Movimientos de una cuenta
`GET /api/v1/accounts/:id/transactions?limit=<n>` SHALL responder 200 con los `n` movimientos más recientes (20 por defecto, máximo 50) ordenados del más reciente al más antiguo, cada uno con `id`, `description`, `amount` (cadena decimal con signo), `date` (ISO), `status` ("completed", "pending", "failed"), `category` y `reference`.

#### Scenario: Orden y límite
- **WHEN** se solicita `limit=5` de una cuenta con más de 5 movimientos
- **THEN** responde 5 movimientos ordenados de más reciente a más antiguo

#### Scenario: Límite excesivo
- **WHEN** se solicita `limit=500`
- **THEN** responde como máximo 50 movimientos

### Requirement: Fixtures ficticios y relativos al día actual
Los fixtures SHALL contener solo datos ficticios (comercios, referencias y números de cuenta que no corresponden a ninguna entidad real), y las fechas de los movimientos MUST generarse relativas al día actual (por ejemplo, "hace 0, 1, 3 días") de forma determinista para que aparezcan "Hoy" y "Ayer".

#### Scenario: Movimientos recientes
- **WHEN** se solicitan los movimientos de la cuenta de ahorros
- **THEN** incluye al menos un movimiento de hoy y uno de ayer

#### Scenario: Variedad de casos
- **WHEN** se revisan los fixtures
- **THEN** incluyen ingresos, egresos, al menos un movimiento pendiente y uno fallido

### Requirement: Escenarios de la API de cuentas
Los escenarios de simulación SHALL afectar a los recursos de cuentas: "server-error" responde 500, "empty" devuelve una lista de cuentas vacía y "slow" aumenta la latencia.

#### Scenario: Escenario vacío
- **GIVEN** la app abierta con `?mock=empty`
- **WHEN** se solicita el listado de cuentas
- **THEN** responde 200 con una lista vacía

### Requirement: Data managers de dominio
`accounts-manager` y `transactions-manager` SHALL devolver objetos de dominio normalizados (con `amount` y `balance` como cadenas decimales y `date` como cadena ISO) y MUST convertir los errores HTTP en `DataError`.

#### Scenario: Lista normalizada
- **WHEN** `accountsManager.list()` recibe la respuesta del listado
- **THEN** devuelve objetos con `id`, `name`, `type`, `number`, `balance` y `currency`

### Requirement: Caché en memoria invalidable
Los data managers SHALL guardar en memoria el último resultado de cada recurso dentro de la sesión, ofrecer `invalidate()` para descartarlo y registrarse para limpiarse al terminar la sesión.

#### Scenario: Invalidación
- **GIVEN** un listado de cuentas ya cargado
- **WHEN** se llama a `accountsManager.invalidate()` y se vuelve a listar
- **THEN** se realiza una nueva solicitud a la API

#### Scenario: Fin de sesión
- **WHEN** la sesión termina
- **THEN** los data managers no conservan cuentas ni movimientos en memoria

### Requirement: Cancelación de solicitudes
Los data managers SHALL aceptar una señal de cancelación (`AbortSignal`) y MUST no lanzar errores visibles cuando una solicitud se cancela.

#### Scenario: Salir de la página
- **GIVEN** una solicitud en curso de movimientos
- **WHEN** la página se abandona y se cancela la señal
- **THEN** la solicitud se interrumpe sin error visible
