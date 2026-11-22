William's Bar: plan de desarrollo para Claude Code
17 nov 2026 · @Joseph Arrieta
Resumen y decisiones
Se construye el sistema real de William's Bar a partir del prototipo: una aplicación web con Next.js, base de datos Firebase y despliegue en Vercel, usada al mismo tiempo por varios empleados y administradores. Este documento es el plan y la orquestación que se le entrega a Claude Code.
El prototipo de referencia es el diseño "Sistema de Bar" (archivo Main.dc.html). Ese archivo define cómo se ve y cómo se comporta cada pantalla; el sistema real debe verse igual.
Tema
Decisión
Base de datos
Firebase (Firestore + Authentication)
Despliegue
Vercel
Lenguaje
TypeScript con Next.js (App Router)
Inicio de sesión
Usuario y clave, creados por el administrador, sin correo
Roles
Administrador (ve todo) y empleado (solo Clientes)
Cuentas de clientes
Todos los empleados ven todas las cuentas abiertas; queda registrado quién anotó cada cosa
Lo privado
Inventario, ganancias, reportes y usuarios solo los ve el administrador
Licores
Tragos pequeños (₡1.500) y grandes (₡2.000) servidos de una misma botella; el inventario cuenta botellas
Venta sin existencias
Bloqueada: no se puede anotar algo que no hay
Precios
Cerveza ₡1.300, refresco ₡1.000, comida ₡2.000
Cambia una cosa respecto al prototipo: allí cada licor aparece dos veces (pequeño y grande) con conteo propio. En el sistema real cada licor es un solo producto con botellas, y el cliente escoge trago pequeño o grande al anotarlo.
Stack y arquitectura
Todo lo que cambia datos pasa por el servidor; el navegador solo lee en tiempo real. Así un empleado no puede alterar precios, existencias ni cuentas desde su navegador, y dos ventas simultáneas no se pisan.
Pieza
Elección
Para qué
Lenguaje
TypeScript (modo estricto)
Un solo lenguaje en cliente y servidor
Framework
Next.js con App Router
Páginas y rutas de servidor; encaja directo en Vercel
Interfaz
React + CSS propio copiado del prototipo
Verse igual al diseño; sin librerías de componentes que cambien el estilo
Autenticación
Firebase Authentication
Claves cifradas y sesiones manejadas por Firebase
Base de datos
Cloud Firestore
Sincronización en tiempo real y transacciones
Lógica de servidor
Rutas de Next.js en Vercel con Firebase Admin SDK
Ventas, pagos, cierres, usuarios y reportes
Validación
Zod
Revisar cada dato que llega al servidor
Pruebas
Vitest, emulador de Firebase y Playwright
Reglas, lógica y flujo completo con dos sesiones a la vez
Exportes
pdf-lib (PDF) y ExcelJS (Excel)
Reportes descargables generados en el servidor
Flujo de una operación:
1.  El usuario inicia sesión y Firebase le entrega un token con su rol.
2.  La pantalla se suscribe a Firestore y recibe los cambios al instante.
3.  Al anotar un consumo, un pago o un cierre, el navegador llama a una ruta del servidor con el token.
4.  El servidor verifica token y rol, valida los datos y ejecuta una transacción en Firestore.
5.  Firestore avisa a todas las pantallas abiertas y todas se actualizan.
No se usan Cloud Functions. La lógica de servidor corre en Vercel, así que el proyecto de Firebase puede empezar en el plan gratuito.
Modelo de datos en Firestore
Los datos se separan por quién puede leerlos: lo que usan los empleados va en colecciones aparte de lo que solo ve el administrador. Las reglas de Firestore no pueden ocultar campos sueltos, por eso los costos y el dinero no viven en los mismos documentos que el menú.
Colección
Contenido
Quién lee
users/{uid}
nombre, usuario, rol, activo, fecha de creación
Admin todos; cada quien el suyo
products/{id}
nombre, categoría, precio, unidades por caja, existencias, activo
Admin y empleados
productCosts/{id}
costo por caja o por botella
Solo admin
accounts/{id}
nombre del cliente, estado, total, pagado, día de trabajo, quién abrió y quién cerró
Admin y empleados
accounts/{id}/items/{id}
producto, variante, precio al momento, cantidad, quién lo anotó, hora
Admin y empleados
accounts/{id}/payments/{id}
monto, hora, quién cobró
Admin y empleados
ledger/{id}
una fila por venta y por pago: monto, costo al momento, cuenta, día de trabajo, usuario
Solo admin
expenses/{id}
gastos fijos del mes y otros gastos: tipo, descripción, monto, fecha
Solo admin
shifts/{id}
empleado, horas, pago por hora al momento, fecha
Solo admin
settings/app
nombre del bar, pago por hora, hora de corte del día
Solo admin
auditLog/{id}
quién hizo qué y cuándo
Solo admin
Detalles del modelo:
• Existencias de cerveza, refresco y comida: un número entero de unidades. Las cajas se calculan dividiendo entre las unidades por caja.
• Existencias de licor: se guardan en mililitros. Cada licor tiene tamaño de botella, mililitros del trago pequeño y mililitros del trago grande. La pantalla muestra botellas.
• Precio congelado: cada consumo guarda el precio y el costo del momento. Cambiar un precio después no altera cuentas ni reportes anteriores.
• Día de trabajo: cada venta y cada pago guarda el día de trabajo, calculado con la hora de corte en hora de Costa Rica.
• Libro de ventas (ledger): Ganancias y Reportes se calculan desde ahí, no desde las cuentas. Por eso borrar u ocultar una cuenta no cambia los ingresos.
• Cuentas cerradas: no se borran de la base. Las cerradas y pagadas de días anteriores simplemente dejan de mostrarse en Clientes.
Reglas de negocio
Estas reglas salen del prototipo y de lo acordado; Claude Code debe implementarlas tal cual y cubrir cada una con una prueba.
Inventario (solo administrador)
• Catálogo inicial: las 11 cervezas, 6 licores, 6 refrescos y 7 comidas del prototipo, todos con existencias en 0.
• Cerveza y refresco: 24 unidades por caja. Se puede sumar o restar una unidad, sumar una caja o escribir el conteo físico.
• Licor: se cuenta en botellas; cada trago rebaja los mililitros de su tamaño.
• Estados: Disponible, Bajo (5 unidades o menos; 3 en comidas) y Agotado.
• Se pueden crear productos nuevos y cambiar precios.
Clientes (administrador y empleados)
• Se abre una cuenta con el nombre del cliente. El mismo nombre puede repetirse otro día; cada cuenta muestra su fecha.
• Anotar un consumo rebaja las existencias en la misma operación. Si no hay existencias, la operación se rechaza y la pantalla muestra "Agotado".
• Quitar un consumo devuelve las existencias.
• Pago: registra un monto y la cuenta sigue abierta. Vacío paga todo lo que debe; con monto paga esa parte. Nunca más de lo que debe.
• Cerrar cuenta: cobra lo que quede pendiente y pasa la cuenta a Cerradas.
• Una cuenta cerrada no admite más consumos. Se puede reabrir.
• Eliminar: con confirmación en dos pasos. Los pagos ya hechos se conservan en el libro de ventas.
• Limpieza diaria: las cuentas cerradas y pagadas dejan de mostrarse al cambiar el día de trabajo. Las abiertas o con saldo siguen visibles.
Ganancias (solo administrador)
• Vistas por día y por mes.
• Ingresos: suma de los pagos recibidos en el período, con el nombre del cliente y el monto.
• Costos de compra: costo de lo vendido en el período. Caja de cerveza ₡20.000 entre 24 unidades; licor según el costo de la botella y los mililitros del trago.
• Gastos fijos del mes: alquiler, luz, agua e internet. En la vista por día se descuenta la parte de ese día.
• Empleados: horas trabajadas por ₡1.800 la hora (monto editable).
• Otros gastos: descripción, monto y fecha.
• Ganancia neta = ingresos − costos de compra − gastos.
Reportes (solo administrador)
• El mismo detalle de Ganancias para un día o un mes, exportable a PDF y a Excel.
Usuarios (solo administrador)
• Crear usuarios con nombre, usuario, clave y rol; cambiar clave; cambiar rol; eliminar con confirmación.
• Puede haber varios administradores. Nadie se elimina a sí mismo y siempre queda al menos un administrador.
Hay una diferencia con el prototipo: allí se podía anotar un consumo sin existencias. En el sistema real eso queda bloqueado, como usted pidió.
Seguridad
La seguridad se aplica en el servidor y en las reglas de Firestore, no en la pantalla. Ocultar una pestaña no protege nada por sí solo: un empleado no debe poder leer ganancias aunque abra las herramientas del navegador.
Capa
Medida
Inicio de sesión
Firebase Authentication. El usuario se convierte por dentro en una dirección interna (usuario@williamsbar.internal); la persona solo escribe usuario y clave
Claves
Las guarda y cifra Firebase; el sistema nunca las almacena. Mínimo 8 caracteres
Roles
Guardados como custom claims en el token, puestos solo por el servidor. Nadie puede cambiarse su propio rol
Reglas de Firestore
Toda escritura desde el navegador está negada. Lectura según el rol y solo para usuarios activos
Rutas de servidor
Cada una verifica el token, el rol y que el usuario siga activo, y valida los datos con Zod
Usuario eliminado
Se desactiva en Firebase y se revocan sus sesiones al instante
App Check
Solo la aplicación real puede hablar con Firestore (reCAPTCHA)
Fuerza bruta
Bloqueo de intentos de Firebase más límite de peticiones por usuario en las rutas
Secretos
La llave de servicio de Firebase vive solo en variables de entorno de Vercel, nunca en el repositorio
Navegador
Encabezados de seguridad (CSP, HSTS, X-Frame-Options), solo HTTPS
Auditoría
Cada venta, pago, cierre, eliminación y cambio de usuario queda en auditLog con quién y cuándo
Sesión
Cierre automático tras un tiempo sin uso, para computadoras compartidas del bar
Dependencias
npm audit en cada fase y sin paquetes innecesarios
Primer administrador: se crea una sola vez con un script que se corre desde la computadora del desarrollador. La pantalla "Crear administrador" del prototipo no existe en el sistema real, porque dejaría que cualquiera con el enlace se nombrara administrador.
Las reglas de Firestore se prueban en el emulador con casos de ataque: empleado leyendo ledger, empleado escribiendo en products, usuario sin sesión leyendo cuentas y usuario desactivado con token viejo.
Sincronización y concurrencia
Varias personas usan el sistema a la vez, así que cada operación de venta es una transacción atómica en el servidor: o se hace completa o no se hace.
• Tiempo real: las pantallas de Clientes e Inventario usan suscripciones de Firestore. Lo que anota un empleado aparece en las demás pantallas sin recargar.
• No vender lo que no hay: la transacción lee las existencias, verifica que alcancen, rebaja y agrega el consumo en un solo paso. Si dos empleados piden la última cerveza al mismo tiempo, una operación pasa y la otra recibe "Agotado".
• No cargar a la cuenta equivocada: la operación lleva el identificador de la cuenta, no el nombre. El servidor verifica que la cuenta exista y esté abierta, y la pantalla mantiene visible el nombre del cliente mientras se anota.
• Dos cuentas con el mismo nombre: se distinguen por fecha y hora de apertura y por quién las abrió.
• Doble toque o reintento: cada operación lleva una llave única; si llega repetida, el servidor no la aplica dos veces.
• Pagos: el monto se valida contra el saldo dentro de la transacción, para que dos cobros simultáneos no cobren de más.
• Cuenta cerrada mientras otro la tiene abierta: el consumo se rechaza y la pantalla avisa que la cuenta ya se cerró.
• Sin internet: la pantalla muestra "Sin conexión" y bloquea ventas y pagos hasta que vuelva. No se guardan ventas pendientes, porque no se podría garantizar las existencias.
• Hora: todas las fechas las pone el servidor, no el reloj de cada computadora.
Diseño: igual al prototipo
El archivo Main.dc.html del prototipo es la fuente de verdad visual y se copia al repositorio en design/Main.dc.html. Claude Code debe leerlo antes de escribir cualquier pantalla y copiar los valores exactos, sin redondear ni "mejorar".
• Estilos: copiar tal cual el bloque <style> del prototipo a un CSS global: vidrio líquido (.glass), botones, píldoras, etiquetas de estado, campos y filas de reporte.
• Colores y fondo: negro y café con las tres luces animadas; acento #e5a85f; texto #f7efe6.
• Tipografía: Bricolage Grotesque en títulos e Inter en texto, cargadas con next/font.
• Animaciones: todas las del prototipo, con sus tiempos y curvas: entrada de la tarjeta de login, botella que se destapa al entrar ("¡Pura vida!"), tapa que se cierra al salir ("¡Hasta luego!"), entrada escalonada de tarjetas al cambiar de pestaña o categoría, y brillo al pasar el mouse.
• Estructura: las mismas pestañas y el mismo orden: Inventario, Clientes, Ganancias, Reportes y Usuarios.
• Textos: los mismos textos en español del prototipo.
• Foto de fondo: dejar lista la capa para la foto del bar; el dueño la entrega después.
• Accesibilidad: respetar prefers-reduced-motion, botones y campos reales, y que funcione en teléfono.
Cambios permitidos respecto al prototipo, y solo estos: el login valida contra Firebase, los licores se anotan como trago pequeño o grande, los productos agotados no se pueden anotar, y aparecen los avisos nuevos ("Agotado", "Sin conexión", "La cuenta ya se cerró").
Orquestación: fases para Claude Code
El trabajo va en 9 fases, cada una en su propia rama y con su propio pull request. Claude Code no pasa a la siguiente fase hasta que las pruebas de la actual pasen y el dueño la apruebe.
Fase
Qué se construye
Se da por terminada cuando
0. Base
Proyecto Next.js con TypeScript estricto, lint, emulador de Firebase, variables de entorno, CLAUDE.md con las reglas de este plan
El proyecto corre en local contra el emulador y el pipeline de pruebas pasa
1. Diseño
CSS global copiado del prototipo, componentes base y pantalla de login con sus animaciones, todavía sin datos
Las pantallas se ven igual al prototipo lado a lado, en escritorio y teléfono
2. Usuarios y roles
Login con usuario y clave, script del primer administrador, rutas de servidor para crear, editar y eliminar usuarios, protección de rutas por rol
Un empleado solo llega a Clientes; un administrador ve todo; un usuario eliminado pierde la sesión
3. Datos y reglas
Colecciones, índices, reglas de Firestore y carga del catálogo inicial
Las pruebas de reglas en el emulador pasan, incluidos los casos de ataque
4. Inventario
Pantalla de inventario en tiempo real con todas sus acciones
Dos administradores ven el mismo conteo actualizarse sin recargar
5. Clientes
Cuentas, consumos, pagos, cierre, reapertura, eliminación y limpieza diaria, todo con transacciones
La prueba de dos sesiones vendiendo la última unidad deja una venta y un "Agotado"
6. Ganancias
Ingresos, costos, gastos fijos, horas de empleados y otros gastos, por día y por mes
Los totales coinciden con un caso calculado a mano
7. Reportes
Reporte por día y por mes con exportación a PDF y Excel
Los archivos abren bien y sus totales coinciden con la pantalla
8. Blindaje
App Check, encabezados de seguridad, límite de peticiones, auditoría, cierre por inactividad y revisión de dependencias
La revisión de seguridad no deja hallazgos abiertos
9. Despliegue
Proyecto en Vercel, variables de entorno, reglas e índices desplegados, prueba en producción y guía de uso
El dueño entra al enlace de producción y completa una venta de principio a fin
Reglas de trabajo para Claude Code:
• Leer design/Main.dc.html y este plan antes de cada fase.
• Escribir primero las pruebas de las reglas de negocio de la fase, luego el código.
• No guardar llaves ni claves en el repositorio.
• Al terminar cada fase, entregar un resumen corto: qué se hizo, qué se probó y qué quedó pendiente.
• Si algo de este plan no está claro o falta un dato, preguntar al dueño en lugar de inventar.
Prompt inicial para Claude Code
Guarde este documento en el repositorio como docs/PLAN.md, copie el prototipo a design/Main.dc.html y pegue esto en Claude Code:
Vas a construir el sistema real de William's Bar. Antes de escribir código:

1. Lee completo docs/PLAN.md. Es el plan aprobado por el dueño: stack, modelo de
   datos, reglas de negocio, seguridad, concurrencia y fases.
2. Lee completo design/Main.dc.html. Es el prototipo y la fuente de verdad visual.
   El sistema debe verse y animarse igual; copia valores exactos de CSS, no los
   redondees ni los cambies.
3. Crea CLAUDE.md en la raíz con las reglas de trabajo y las decisiones del plan,
   para que cada sesión futura las siga.

Reglas que no se negocian:
- TypeScript estricto, Next.js App Router, Firebase (Auth + Firestore), Vercel.
- Toda escritura de datos pasa por rutas de servidor con Firebase Admin SDK,
  dentro de transacciones. Las reglas de Firestore niegan toda escritura desde
  el navegador.
- Cada ruta verifica token, rol y usuario activo, y valida la entrada con Zod.
- No se puede vender un producto sin existencias ni anotar en una cuenta cerrada.
- Los empleados solo acceden a Clientes. Inventario, Ganancias, Reportes y
  Usuarios son solo de administradores, también a nivel de reglas y de servidor.
- Ningún secreto en el repositorio.

Forma de trabajo:
- Sigue las fases 0 a 9 del plan, en orden, una rama y un pull request por fase.
- En cada fase escribe primero las pruebas (Vitest, emulador de Firebase,
  Playwright) y luego el código. No avances si algo falla.
- Al cerrar cada fase, detente y entrégame un resumen: qué hiciste, qué probaste
  y qué quedó pendiente. Espera mi aprobación antes de seguir.
- Si un dato falta o el plan es ambiguo, pregúntame. No inventes montos, tamaños
  ni reglas.

Empieza por la fase 0 y dime qué necesitas de mí (proyecto de Firebase, cuenta
de Vercel, repositorio) antes de arrancar.
Lo que usted debe preparar y datos pendientes
Son cuentas que solo usted puede crear y datos que solo el bar conoce. Claude Code los va a pedir en la fase 0 y en la 3.
Cuentas y accesos
[ ] Repositorio en GitHub para el proyecto
[ ] Proyecto de Firebase con Authentication (correo y clave) y Firestore activados
[ ] Cuenta de Vercel conectada al repositorio
[ ] Llave de servicio de Firebase, guardada solo en las variables de entorno de Vercel
[ ] Nombre, usuario y clave del primer administrador (la dueña)
Datos del bar que faltan
[ ] Tamaño de la botella de cada licor y mililitros del trago pequeño y del grande
[ ] Costo real de cada botella de licor (en el prototipo son inventados)
[ ] Costo de refrescos y comidas, si quiere que se descuenten en Ganancias
[ ] Montos mensuales de alquiler, luz, agua e internet
[ ] Hora de corte del día de trabajo (por ejemplo 5:00 a. m., si el bar cierra después de medianoche)
[ ] Foto del bar para el fondo
Para tener en cuenta
• El plan gratuito de Firebase alcanza para empezar. Los respaldos automáticos de la base requieren el plan de pago; mientras tanto, el respaldo es la exportación a Excel desde Reportes.
• Los datos que hoy están en el prototipo viven en el navegador y no se pasan solos al sistema real. El inventario se carga de nuevo con el conteo físico.