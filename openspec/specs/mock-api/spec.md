# mock-api Specification

## Purpose
Aislar todo acceso a datos en una capa propia contra una API simulada con datos ficticios, de modo que las páginas no conozcan la red y los estados de carga y error sean fáciles de probar.

## Requirements

### Requirement: Único punto de acceso a la red
Todo acceso HTTP SHALL pasar por un cliente en `src/data/`, y las páginas y componentes MUST NOT llamar a `fetch` directamente; una regla de lint lo hace cumplir.

#### Scenario: fetch fuera de la capa de datos
- **WHEN** un archivo fuera de `src/data/` usa `fetch`
- **THEN** el lint falla indicando el archivo y la regla

### Requirement: Data managers
El acceso a cada recurso SHALL exponerse mediante un data manager que devuelve objetos de dominio ya normalizados y no la respuesta HTTP cruda.

#### Scenario: Consulta de salud
- **WHEN** la app invoca `healthManager.check()`
- **THEN** recibe `{ status: 'ok' }` sin conocer el formato de la respuesta HTTP

### Requirement: Errores tipados
El cliente SHALL convertir los fallos (red, tiempo agotado, HTTP 4xx y 5xx) en un `DataError` con `code`, `status` y la clave de mensaje i18n correspondiente, y MUST NOT filtrar detalles técnicos al usuario.

#### Scenario: Error del servidor
- **GIVEN** que la API simulada responde 500
- **WHEN** un data manager realiza la consulta
- **THEN** lanza un `DataError` con `code` "server-error" y una clave de mensaje traducible

#### Scenario: Sin conexión
- **GIVEN** que la solicitud falla por red
- **WHEN** un data manager realiza la consulta
- **THEN** lanza un `DataError` con `code` "network-error"

### Requirement: API simulada con peticiones reales
La API simulada SHALL interceptar las peticiones HTTP del navegador (visibles en la pestaña de red) en rutas bajo `/api/v1/` mediante MSW, y funcionar igual en desarrollo, en pruebas y en la demo desplegada.

#### Scenario: Consulta de salud
- **WHEN** el navegador solicita `GET /api/v1/health`
- **THEN** responde 200 con `{ "status": "ok" }` desde la API simulada

#### Scenario: Demo desplegada en subruta
- **GIVEN** que la app se sirve bajo `/cells-wallet/`
- **WHEN** se inicia el simulador
- **THEN** el service worker se registra y las peticiones a `/api/v1/` se interceptan

### Requirement: Datos ficticios deterministas
Los fixtures SHALL contener únicamente datos ficticios (personas, cuentas, movimientos) generados de forma determinista, sin datos reales ni números de cuenta válidos de ninguna entidad.

#### Scenario: Reproducibilidad
- **WHEN** se carga el simulador dos veces
- **THEN** los fixtures son idénticos

### Requirement: Latencia configurable
La API simulada SHALL aplicar una latencia configurable por escenario (300 ms por defecto en la app y 0 ms en pruebas unitarias) para que los estados de carga sean visibles.

#### Scenario: Latencia por defecto
- **WHEN** se solicita un recurso en la app
- **THEN** la respuesta tarda al menos la latencia configurada

### Requirement: Escenarios de error activables
El simulador SHALL permitir activar escenarios por parámetro de URL (`?mock=<escenario>`) o por almacenamiento local, con al menos "default", "slow", "server-error" y "empty", para probar estados de error y vacío en pruebas E2E.

#### Scenario: Escenario de error
- **GIVEN** la app abierta con `?mock=server-error`
- **WHEN** se solicita cualquier recurso de datos
- **THEN** la API simulada responde 500

#### Scenario: Escenario desconocido
- **WHEN** se abre la app con `?mock=otro`
- **THEN** se usa el escenario "default" y se registra una advertencia en modo desarrollo

### Requirement: Estado en memoria reiniciable
El estado mutable de la API simulada SHALL vivir en memoria y reiniciarse al recargar la página, y las pruebas MUST poder reiniciarlo explícitamente.

#### Scenario: Recarga
- **GIVEN** un estado modificado durante la sesión
- **WHEN** se recarga la página
- **THEN** el estado vuelve a los fixtures originales

### Requirement: Simulador en pruebas unitarias
Las pruebas unitarias SHALL poder ejecutar los mismos handlers de la API simulada en Node, sin servidor externo.

#### Scenario: Prueba de un data manager
- **WHEN** una prueba unitaria usa el simulador en Node y llama a `healthManager.check()`
- **THEN** obtiene `{ status: 'ok' }` sin red real
