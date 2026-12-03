# language: es
Característica: Mis cuentas

  Antecedentes:
    Dado que la aplicación está servida con una sesión

  Escenario: Ver mis cuentas con el saldo oculto
    Cuando abro el dashboard
    Y espero a que se carguen mis cuentas
    Entonces veo las tarjetas de mis cuentas con el número enmascarado
    Y ningún saldo ni número de cuenta completo está en la página

  Escenario: Revelar el saldo de una cuenta
    Cuando abro el dashboard
    Y espero a que se carguen mis cuentas
    Y revelo el saldo de la primera tarjeta
    Entonces solo la primera tarjeta muestra su saldo

  Escenario: Seleccionar otra cuenta
    Cuando abro el dashboard
    Y espero a que se carguen mis cuentas
    Entonces la primera cuenta está seleccionada y veo sus movimientos
    Cuando selecciono la segunda cuenta
    Entonces solo la segunda tarjeta queda seleccionada
    Y se anuncia la cuenta cuyos movimientos se muestran

  Escenario: Reactivar la cuenta seleccionada
    Cuando abro el dashboard
    Y espero a que se carguen mis cuentas
    Y selecciono la segunda cuenta
    Y activo la tarjeta ya seleccionada
    Entonces sigue seleccionada

  Escenario: Ver todos los movimientos
    Cuando abro el dashboard
    Y espero a que se carguen mis cuentas
    Entonces veo un enlace real a todos los movimientos de la cuenta

  Escenario: Detalle de cuenta por enlace
    Cuando abro el dashboard
    Y espero a que se carguen mis cuentas
    Y abro el detalle de la primera cuenta desde el enlace
    Entonces veo el detalle de esa cuenta con sus movimientos
    Y el documento menciona el nombre de la cuenta

  Escenario: Abrir y cerrar el detalle de un movimiento
    Cuando abro el dashboard
    Y espero a que se carguen mis cuentas
    Y abro un movimiento de la lista
    Entonces veo el diálogo con el detalle del movimiento
    Cuando cierro el detalle con el teclado
    Entonces el foco vuelve a la fila del movimiento

  Escenario: Sin cuentas
    Dado que visito el dashboard con el escenario "empty"
    Entonces veo el mensaje de que aún no tengo cuentas y ninguna lista

  Escenario: Error al cargar las cuentas
    Dado que visito el dashboard con el escenario "server-error"
    Entonces veo el error al cargar mis cuentas con un botón de reintento

  Escenario: Cargando las cuentas
    Dado que visito el dashboard con el escenario "slow"
    Entonces veo tarjetas de esqueleto y el anuncio de carga
    Y ningún saldo ni número de cuenta completo está en la página

  Escenario: Cuenta inexistente por enlace
    Dado que abro el detalle de una cuenta inexistente
    Entonces veo el mensaje de cuenta no encontrada con el enlace de regreso

  Escenario: Dashboard accesible en tema claro
    Cuando abro el dashboard
    Y espero a que se carguen mis cuentas
    Y activo el tema claro
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Dashboard accesible en tema oscuro
    Cuando abro el dashboard
    Y espero a que se carguen mis cuentas
    Y activo el tema oscuro
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Dashboard que arranca en oscuro y cambia a claro
    Dado que abro el dashboard con el tema oscuro
    Y espero a que se carguen mis cuentas
    Y el tema aplicado es oscuro
    Cuando activo el tema claro
    Y el tema aplicado es claro
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Detalle de cuenta accesible en ambos temas
    Cuando abro el dashboard
    Y espero a que se carguen mis cuentas
    Y abro el detalle de la primera cuenta desde el enlace
    Y activo el tema claro
    Entonces la página no tiene violaciones graves de accesibilidad
    Cuando activo el tema oscuro
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Diálogo de movimiento accesible en ambos temas
    Cuando abro el dashboard
    Y espero a que se carguen mis cuentas
    Y abro un movimiento de la lista
    Y activo el tema claro
    Entonces la página no tiene violaciones graves de accesibilidad
    Cuando activo el tema oscuro
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Dashboard en inglés
    Cuando abro el dashboard
    Y cambio el idioma a inglés
    Y espero a que se carguen mis cuentas
    Entonces el documento está en inglés
    Y la página está traducida al inglés

  Escenario: Dashboard en 320 px
    Cuando visito el dashboard con un viewport de 320 px
    Y espero a que se carguen mis cuentas
    Entonces no hay desplazamiento horizontal
