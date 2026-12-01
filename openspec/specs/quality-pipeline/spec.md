# quality-pipeline Specification

## Purpose
Garantizar calidad reproducible con lint, formato, pruebas unitarias, pruebas E2E con escenarios BDD, convención de commits y CI/CD, incluyendo el deploy a GitHub Pages.

## Requirements

### Requirement: Lint y formato
El proyecto SHALL exponer `pnpm run lint` y `pnpm run format:check`, y ambos MUST fallar con código distinto de 0 ante infracciones.

#### Scenario: Código con infracción
- **WHEN** un archivo de `src/` incumple una regla de lint o de formato
- **THEN** el comando correspondiente termina con código distinto de 0 e indica archivo y regla

#### Scenario: Código conforme
- **WHEN** todo el código cumple las reglas
- **THEN** ambos comandos terminan con código 0

### Requirement: Pruebas unitarias
El proyecto SHALL ejecutar con `pnpm test` pruebas unitarias de lógica, data managers y páginas, y reportar cobertura con `pnpm run test:coverage`.

#### Scenario: Ejecución
- **WHEN** se ejecuta `pnpm test`
- **THEN** corren las pruebas `*.test.js` de `src/` y terminan en verde

#### Scenario: Cobertura
- **WHEN** se ejecuta `pnpm run test:coverage`
- **THEN** se genera un reporte en `coverage/`

### Requirement: Pruebas E2E con BDD
El proyecto SHALL ejecutar con `pnpm run e2e` escenarios Gherkin (`.feature`) en Cypress contra la app construida, con los steps en archivos aparte, y MUST incluir un escenario de arranque y una verificación de accesibilidad con axe en tema claro y oscuro.

#### Scenario: Escenario de arranque
- **GIVEN** la app servida
- **WHEN** se ejecuta el escenario "La aplicación arranca"
- **THEN** la página de inicio muestra su título y no hay errores en consola

#### Scenario: Accesibilidad
- **WHEN** se ejecuta la verificación de accesibilidad sobre `home` en tema claro y oscuro
- **THEN** no hay violaciones de nivel serio o crítico

### Requirement: Conventional Commits
El repositorio SHALL rechazar mensajes de commit que no sigan Conventional Commits (`feat`, `fix`, `test`, `docs`, `chore`, `ci`).

#### Scenario: Mensaje inválido
- **WHEN** se intenta hacer commit con el mensaje "cambios varios"
- **THEN** el hook de commit lo rechaza e indica el formato esperado

#### Scenario: Mensaje válido
- **WHEN** se hace commit con "chore: add eslint config"
- **THEN** el commit se acepta

### Requirement: CI en cada pull request
GitHub Actions SHALL ejecutar lint, formato, pruebas unitarias, build y pruebas E2E headless en cada pull request hacia `develop` y `main`, con fin-elements disponible en el entorno, y un fallo en cualquier paso MUST marcar el check como fallido.

#### Scenario: PR con prueba E2E rota
- **WHEN** se abre un pull request con un escenario E2E fallido
- **THEN** el workflow falla en el paso de E2E

#### Scenario: PR conforme
- **WHEN** se abre un pull request que pasa todos los pasos
- **THEN** el workflow termina en verde

### Requirement: Deploy a GitHub Pages
GitHub Actions SHALL construir y publicar la app en GitHub Pages en cada push a `main`, con la ruta base del repositorio, y MUST NOT publicar desde otras ramas.

#### Scenario: Merge a main
- **WHEN** se hace push a `main`
- **THEN** el workflow construye la app y la despliega a GitHub Pages y la app funciona bajo la subruta del repositorio

#### Scenario: Push a una rama feature
- **WHEN** se hace push a `feature/*`
- **THEN** no se ejecuta ningún deploy

### Requirement: Dependencia local de fin-elements
El proyecto SHALL consumir `fin-elements` desde el repositorio hermano mediante un enlace local y documentar cómo prepararlo, y el CI MUST construir fin-elements antes de instalar y probar la app.

#### Scenario: Entorno limpio
- **WHEN** una persona sigue el README con ambos repositorios clonados lado a lado
- **THEN** puede instalar, probar y servir la app sin pasos no documentados

### Requirement: Documentación de contribución
El README SHALL describir en inglés los comandos, la estructura de carpetas, el flujo Gitflow, la convención de commits y cómo ejecutar los escenarios BDD.

#### Scenario: Onboarding
- **WHEN** una persona nueva sigue el README
- **THEN** puede ejecutar la app, las pruebas unitarias y los escenarios E2E
