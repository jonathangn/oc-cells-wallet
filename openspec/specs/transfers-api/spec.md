# transfers-api Specification

## Purpose

Simular beneficiarios y transferencias con reglas de negocio realistas e idempotencia, actualizando los saldos y movimientos en memoria para que el resto de la app refleje la operación.

## Requirements

### Requirement: Listado de beneficiarios
`GET /api/v1/beneficiaries` SHALL responder 200 con los beneficiarios ficticios de la persona autenticada, cada uno con `id`, `name`, `bank` (entidad ficticia), `accountNumber` y `blocked`, y MUST responder 401 `unauthorized` sin token válido.

#### Scenario: Usuario de demostración
- **WHEN** se solicita el listado de beneficiarios con sesión
- **THEN** responde 200 con al menos tres beneficiarios, uno de ellos bloqueado

### Requirement: Creación de una transferencia
`POST /api/v1/transfers` con `{ sourceAccountId, destination: { type: "own" | "beneficiary", id }, amount, note }` y la cabecera `Idempotency-Key` SHALL responder 201 con `{ id, reference, status: "completed", amount, createdAt, source, destination, note }` donde `source` y `destination` solo incluyen el nombre y el número enmascarado.

#### Scenario: Transferencia a un beneficiario
- **GIVEN** una cuenta de origen con saldo suficiente
- **WHEN** se crea una transferencia de "100000" a un beneficiario habilitado
- **THEN** responde 201 con una referencia y estado "completed"

### Requirement: Reglas de negocio
La API SHALL validar, y responder 422 con un `code` estable: "insufficient-funds" si el monto supera el saldo disponible, "limit-exceeded" (con `limit`) si supera 5.000.000 COP por transferencia, "invalid-amount" si es menor a 1.000 o no es un monto válido, "same-account" si origen y destino son la misma cuenta, "invalid-source" si el origen no es de ahorros o corriente de la persona, y "invalid-destination" si el destino no existe o está bloqueado.

#### Scenario: Saldo insuficiente
- **WHEN** se solicita un monto mayor al saldo de la cuenta de origen
- **THEN** responde 422 con `code` "insufficient-funds" sin revelar el saldo

#### Scenario: Límite por transferencia
- **WHEN** se solicita un monto de "6000000"
- **THEN** responde 422 con `code` "limit-exceeded" y `limit` "5000000"

#### Scenario: Beneficiario bloqueado
- **WHEN** se solicita una transferencia al beneficiario bloqueado
- **THEN** responde 422 con `code` "invalid-destination"

#### Scenario: Misma cuenta
- **WHEN** origen y destino son la misma cuenta propia
- **THEN** responde 422 con `code` "same-account"

### Requirement: Idempotencia
Dos solicitudes con la misma `Idempotency-Key` y el mismo cuerpo SHALL producir una sola transferencia y devolver la misma respuesta, y una solicitud con la misma clave y un cuerpo distinto MUST responder 409 con `code` "idempotency-conflict".

#### Scenario: Reintento con la misma clave
- **GIVEN** una transferencia ya creada con la clave K
- **WHEN** se repite la solicitud con la clave K y el mismo cuerpo
- **THEN** responde 201 con el mismo `id` y el saldo solo se descuenta una vez

#### Scenario: Clave reutilizada con otro cuerpo
- **WHEN** se envía la clave K con un monto distinto
- **THEN** responde 409 con `code` "idempotency-conflict"

#### Scenario: Sin clave
- **WHEN** se solicita una transferencia sin `Idempotency-Key`
- **THEN** responde 400 con `code` "missing-idempotency-key"

### Requirement: Efecto sobre saldos y movimientos
Una transferencia exitosa SHALL descontar el monto del saldo del origen, sumarlo al destino si es una cuenta propia y añadir un movimiento "Transferencia a {nombre}" (egreso, categoría "transfer", estado "completed") al origen y, si el destino es propio, un ingreso en el destino, de modo que `GET /accounts` y `GET /accounts/:id/transactions` los reflejen.

#### Scenario: Reflejo en las cuentas
- **GIVEN** una transferencia exitosa de "100000" desde la cuenta de ahorros a un beneficiario
- **WHEN** se consultan las cuentas y los movimientos del origen
- **THEN** el saldo es 100000 menor y el primer movimiento es el egreso de la transferencia

### Requirement: Respuesta perdida simulada
El escenario "transfer-lost-response" SHALL procesar la primera transferencia pero hacer fallar la respuesta con error de red, de modo que reintentar con la misma `Idempotency-Key` devuelva el resultado sin duplicarla.

#### Scenario: Reintento tras respuesta perdida
- **GIVEN** la app abierta con `?mock=transfer-lost-response`
- **WHEN** la primera solicitud falla por red y se reintenta con la misma clave
- **THEN** la respuesta es la transferencia ya creada y existe un solo movimiento

### Requirement: Escenarios de error del servidor
El escenario "server-error" SHALL hacer fallar con 500 las solicitudes de transferencias y beneficiarios, y "slow" MUST aumentar su latencia.

#### Scenario: Error del servidor
- **GIVEN** la app abierta con `?mock=server-error`
- **WHEN** se solicita una transferencia
- **THEN** responde 500

### Requirement: Data managers
`beneficiariesManager` y `transfersManager` SHALL devolver objetos de dominio normalizados, convertir los fallos en `DataError` con el `code` de negocio, enviar la clave de idempotencia y MUST invalidar las cachés de cuentas y movimientos tras una transferencia exitosa.

#### Scenario: Invalidación de cachés
- **WHEN** `transfersManager.create(...)` termina con éxito
- **THEN** `accountsManager` y `transactionsManager` descartan su caché

### Requirement: Datos ficticios
Los beneficiarios, entidades y números de cuenta SHALL ser ficticios y no corresponder a personas ni entidades reales, y estar documentados en el README.

#### Scenario: Documentación
- **WHEN** se lee la sección de demostración del README
- **THEN** aparecen los beneficiarios de prueba (incluido el bloqueado) con la aclaración de que son ficticios
