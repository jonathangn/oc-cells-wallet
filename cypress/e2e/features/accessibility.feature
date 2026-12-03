# language: es
Característica: Accesibilidad y diseño responsive

  Antecedentes:
    Dado que la aplicación está servida con una sesión

  Escenario: Home en tema claro
    Cuando visito la ruta raíz
    Y activo el tema claro
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Home en tema oscuro
    Cuando visito la ruta raíz
    Y activo el tema oscuro
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Home que arranca en oscuro y cambia a claro
    # The dark-to-light switch is the one that broke when the transition freeze
    # missed the shadow roots, so it is covered on purpose.
    Dado que abro la aplicación con el tema oscuro
    Y el tema aplicado es oscuro
    Cuando activo el tema claro
    Y el tema aplicado es claro
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Ancho móvil de 320 px
    Cuando visito la ruta raíz con un viewport de 320 px
    Entonces no hay desplazamiento horizontal
