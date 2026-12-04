# language: es
Característica: Estructura de la aplicación

  Antecedentes:
    Dado que la aplicación está servida con una sesión

  Escenario: La aplicación arranca
    Cuando visito la ruta raíz
    Entonces veo el título de inicio
    Y la consola no tiene errores

  Escenario: Ruta inexistente
    Cuando visito una ruta inexistente
    Entonces veo la página no encontrada
    Y el enlace de regreso apunta al inicio

  Escenario: Cambiar a inglés
    Cuando cambio el idioma a inglés
    Entonces el documento está en inglés
    Y el título de inicio está en inglés

  Escenario: Cambiar a tema oscuro
    Cuando cambio el tema a oscuro
    Entonces el documento usa el tema oscuro

  Escenario: Enlace de salto
    Entonces el enlace de salto es el primer elemento enfocable
    Cuando activo el enlace de salto
    Entonces el foco está en el contenido principal

  Escenario: Navegación programática
    Cuando visito una ruta inexistente
    Y navego programáticamente al inicio
    Entonces la URL es el inicio
    Y veo el título de inicio
