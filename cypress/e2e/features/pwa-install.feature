# language: es
Característica: Instalación como aplicación web

  Antecedentes:
    Dado que la aplicación está servida con una sesión

  Escenario: El manifest y los iconos son instalables
    Cuando visito la ruta raíz
    Entonces el documento enlaza un manifest
    Y el manifest responde 200 con nombre, display e iconos
    Y cada icono declarado responde 200
    Y la aplicación no tiene errores de instalabilidad
