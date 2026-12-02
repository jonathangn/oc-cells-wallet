# language: es
Característica: Acceso con código de un solo uso

  Antecedentes:
    Dado que no tengo una sesión

  Escenario: Apertura de la página
    Entonces veo el título "Ingresa a tu cuenta"
    Y la URL es el login

  Escenario: Acceso correcto
    Cuando ingreso el documento "1000000001" y continúo
    Entonces veo la fase de código
    Cuando ingreso el código "123456"
    Entonces veo el saludo con "Ana Pérez"
    Y ni el almacenamiento de la pestaña ni el persistente contienen el código "123456"

  Escenario: Código incorrecto
    Cuando ingreso el documento "1000000001" y continúo
    Y ingreso el código "000000"
    Entonces veo el mensaje "Código incorrecto. Te quedan 2 intentos."
    Y el campo del código está vacío y enfocado

  Escenario: Bloqueo tras tres intentos
    Dado que abro el login con el escenario "fast-timers"
    Cuando ingreso el documento "1000000001" y continúo
    Y ingreso un código incorrecto tres veces
    Entonces el campo del código está deshabilitado
    Y veo el mensaje "Demasiados intentos"
    Cuando espero a que termine el bloqueo
    Entonces veo el mensaje "Ya puedes pedir un código nuevo"

  Escenario: Reenvío disponible
    Dado que abro el login con el escenario "fast-timers"
    Cuando ingreso el documento "1000000001" y continúo
    Entonces el botón de reenviar está deshabilitado y muestra el tiempo restante
    Cuando reenvío el código cuando la espera termina
    Entonces el campo del código está vacío y enfocado

  Escenario: Código vencido con reenvío
    Dado que abro el login con el escenario "fast-timers"
    Cuando ingreso el documento "1000000001" y continúo
    Y espero a que el código venza
    Cuando pido un código nuevo
    Entonces veo la fase de código
    Cuando ingreso el código "123456"
    Entonces veo el saludo con "Ana Pérez"

  Escenario: Ruta protegida con regreso
    Cuando visito la ruta raíz sin sesión
    Entonces veo el título "Ingresa a tu cuenta"
    Y la URL conserva el destino
    Cuando ingreso el documento "1000000001" y continúo
    Y ingreso el código "123456"
    Entonces veo el saludo con "Ana Pérez"
    Y la URL es el inicio

  Escenario: Cierre de sesión
    Dado que la aplicación está servida con una sesión
    Cuando cierro sesión
    Entonces veo el título "Ingresa a tu cuenta"
    Y no queda contenido privado
    Cuando vuelvo atrás
    Entonces veo el título "Ingresa a tu cuenta"
    Y no queda contenido privado

  Escenario: Acceso solo con teclado
    Cuando ingreso el documento "1000000001" con Enter
    Entonces el campo del código tiene el foco
    Cuando ingreso el código "123456"
    Entonces el foco está en el título de inicio
    Y el foco no está en el body

  Escenario: Sesión vencida en pantalla
    Dado que abro el login con el escenario "fast-timers"
    Cuando ingreso el documento "1000000001" y continúo
    Y ingreso el código "123456"
    Entonces veo el saludo con "Ana Pérez"
    Y espero a que la sesión venza
    Entonces veo el mensaje "Tu sesión venció. Ingresa de nuevo."

  Escenario: Recarga con sesión
    Dado que la aplicación está servida con una sesión
    Cuando recargo la página
    Entonces veo el saludo con "Ana Pérez"

  Escenario: Login con sesión activa
    Dado que la aplicación está servida con una sesión
    Cuando visito el login con sesión
    Entonces veo el saludo con "Ana Pérez"

  Escenario: Error del servidor al pedir el código
    Dado que abro el login con el escenario "server-error"
    Cuando ingreso el documento "1000000001" y envío
    Entonces veo el mensaje "El servicio no está disponible"
    Y el documento "1000000001" sigue en el campo

  Escenario: Login accesible en claro y español
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Login accesible en oscuro y español
    Cuando activo el tema oscuro
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Login accesible en claro e inglés
    Cuando cambio el idioma a inglés
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Login accesible en oscuro e inglés
    Cuando cambio el idioma a inglés
    Y activo el tema oscuro
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Código accesible en claro y español
    Cuando ingreso el documento "1000000001" y continúo
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Código accesible en oscuro y español
    Cuando activo el tema oscuro
    Y ingreso el documento "1000000001" y continúo
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Código accesible en claro e inglés
    Cuando cambio el idioma a inglés
    Y ingreso el documento "1000000001" y continúo
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Código accesible en oscuro e inglés
    Cuando cambio el idioma a inglés
    Y activo el tema oscuro
    Y ingreso el documento "1000000001" y continúo
    Entonces la página no tiene violaciones graves de accesibilidad

  Escenario: Login en 320 px
    Cuando visito el login con un viewport de 320 px
    Entonces no hay desplazamiento horizontal
