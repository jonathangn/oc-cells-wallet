# language: es
Característica: Transferir dinero

  Antecedentes:
    Dado que la aplicación está servida con una sesión

  Escenario: Transferencia exitosa a un beneficiario
    Cuando abro la página de transferencia
    Y completo el origen y el monto
    Y elijo un beneficiario y continúo
    Entonces veo el paso 3 con el resumen enmascarado
    Cuando confirmo la transferencia
    Entonces veo el comprobante de la transferencia
    Cuando vuelvo a mis cuentas
    Entonces se muestra el saldo actualizado y el primer movimiento es la transferencia

  Escenario: Transferencia a una cuenta propia
    Cuando abro la página de transferencia
    Y completo el origen y el monto
    Y elijo una cuenta propia y continúo
    Cuando confirmo la transferencia
    Entonces veo el comprobante de la transferencia

  Escenario: Validaciones del paso 1
    Cuando abro la página de transferencia
    Y completo el origen y el monto
    Entonces veo el paso 2 con el foco en su encabezado

  Escenario: Saldo insuficiente
    Cuando abro la página de transferencia
    Y elijo la cuenta corriente
    Y escribo un monto mayor a su saldo
    Entonces permanezco en el paso 1 con el error de saldo insuficiente

  Escenario: Límite por transferencia
    Cuando abro la página de transferencia
    Y completo el origen y un monto de 6000000
    Entonces permanezco en el paso 1 con el error en el monto

  Escenario: Beneficiario bloqueado
    Cuando abro la página de transferencia
    Y completo el origen y el monto
    Y elijo el beneficiario bloqueado
    Cuando confirmo la transferencia
    Entonces vuelvo al paso 2 con el error en el destinatario

  Escenario: Doble clic
    Cuando abro la página de transferencia
    Y completo el origen y el monto
    Y elijo un beneficiario y continúo
    Cuando confirmo la transferencia dos veces seguidas
    Entonces veo el comprobante de la transferencia
    Cuando vuelvo a mis cuentas
    Entonces se muestra el saldo actualizado y el primer movimiento es la transferencia

  Escenario: Reintento tras respuesta perdida
    Dado que abro la transferencia con el escenario "transfer-lost-response"
    Cuando completo el origen y el monto
    Y elijo un beneficiario y continúo
    Y confirmo la transferencia
    Entonces veo el error del servidor con reintento en el paso 3
    Entonces veo el comprobante de la transferencia

  Escenario: Error al preparar la transferencia
    # The loading error. A failure while confirming is covered by "Reintento tras
    # respuesta perdida", which is the only simulated scenario that fails a send.
    Dado que abro la transferencia con el escenario "server-error"
    Entonces veo el error al preparar la transferencia

  Escenario: Sin cuentas elegibles
    Dado que abro la transferencia con el escenario "empty"
    Entonces veo el aviso de que no tengo cuentas desde las cuales transferir

  Escenario: Salida confirmada
    Cuando abro la página de transferencia
    Y completo el origen y el monto
    Y intento salir de la transferencia
    Entonces aparece el diálogo de salida
    Cuando elijo salir del flujo
    Entonces veo el dashboard

  Escenario: Salida cancelada
    Cuando abro la página de transferencia
    Y completo el origen y el monto
    Y intento salir de la transferencia
    Entonces aparece el diálogo de salida
    Cuando elijo seguir en la página
    Entonces sigo en la transferencia con los datos escritos

  Escenario: Volver conservando datos
    Cuando abro la página de transferencia
    Y completo el origen y el monto
    Y vuelvo al paso anterior
    Entonces vuelvo a ver el paso 1 con el origen y el monto escritos

  Escenario: Atrás con datos pendientes
    Cuando abro el dashboard y entro a la transferencia por su enlace
    Y completo el origen y el monto
    Cuando uso el botón atrás del navegador
    Entonces aparece el diálogo de salida
    Y la URL sigue siendo la de la transferencia
    Cuando elijo seguir en la página
    Entonces sigo en la transferencia con los datos escritos

  Escenario: Atrás sin datos pendientes
    Cuando abro el dashboard y entro a la transferencia por su enlace
    Cuando uso el botón atrás del navegador
    Entonces veo el dashboard
    Y no veo el diálogo de salida

  Escenario: Datos sensibles al recargar
    Cuando abro la página de transferencia
    Y guardo el almacenamiento actual
    Y completo el origen y el monto
    Y recargo la página
    Entonces el formulario está vacío y no queda ningún dato escrito

  Escenario: Recorrido solo con teclado
    Cuando abro la página de transferencia
    Y completo el flujo con el teclado
    Entonces veo el comprobante de la transferencia
    Y el foco nunca quedó en el body

  Escenario: Transferencia accesible en ambos temas
    Cuando abro la página de transferencia
    Y completo el origen y el monto
    Y activo el tema claro
    Entonces la página no tiene violaciones graves de accesibilidad
    Cuando activo el tema oscuro
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Transferencia que arranca en oscuro y cambia a claro
    Dado que abro la transferencia con el tema oscuro
    Y completo el origen y el monto
    Y el tema aplicado es oscuro
    Cuando activo el tema claro
    Y el tema aplicado es claro
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Diálogo de salida accesible
    Cuando abro la página de transferencia
    Y completo el origen y el monto
    Y intento salir de la transferencia
    Y activo el tema oscuro
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Transferencia en inglés
    Cuando abro la página de transferencia
    Y cambio el idioma a inglés
    Entonces veo la transferencia en inglés
