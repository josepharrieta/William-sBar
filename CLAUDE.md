# William's Bar — reglas de trabajo

Sistema real de un bar (inventario, cuentas de clientes, ganancias, reportes, usuarios), usado a la vez por varios empleados y administradores.

**Fuentes de verdad (leerlas completas antes de cada fase):**
- `docs/PLAN.md` — plan aprobado por el dueño: stack, datos, reglas de negocio, seguridad, concurrencia, fases.
- `design/Main.dc.html` — prototipo y fuente de verdad visual. Su bloque `<style>` y su lógica de pantallas se copian tal cual.

Si algo falta o es ambiguo: **preguntar al dueño. No inventar montos, tamaños ni reglas.**

## Reglas que no se negocian

1. TypeScript en modo estricto, Next.js App Router, Firebase (Auth + Firestore), Vercel. Sin Cloud Functions.
2. **Toda escritura de datos pasa por rutas de servidor (Firebase Admin SDK) dentro de transacciones.** Las reglas de Firestore niegan toda escritura desde el navegador. El navegador solo lee en tiempo real.
3. Cada ruta de servidor, en este orden: verifica token → verifica rol → verifica que el usuario siga activo → valida la entrada con Zod → ejecuta la transacción → escribe `auditLog`.
4. No se vende un producto sin existencias ni se anota en una cuenta cerrada. Se decide **dentro** de la transacción, nunca en la pantalla.
5. Empleado = solo Clientes. Inventario, Ganancias, Reportes y Usuarios son solo de administrador: en pantalla, en rutas de servidor **y** en reglas de Firestore.
6. **Ningún secreto en el repositorio.** La llave de servicio de Firebase vive solo en variables de entorno de Vercel (y en `.env.local`, ignorado por git, en local). Mantener `.env.example` sin valores reales.
7. Ocultar una pestaña no protege nada: la seguridad vive en servidor y reglas.

## Forma de trabajo

- Fases 0–9 del plan, **en orden**, una rama (`fase-N-nombre`) y un pull request por fase. Nunca trabajar directo en `main`.
- En cada fase: **primero las pruebas** (Vitest, emulador de Firebase, Playwright), luego el código. Si algo falla, no se avanza.
- Cada regla de negocio del plan lleva su prueba.
- Al cerrar una fase: detenerse y entregar resumen corto (qué se hizo, qué se probó, qué quedó pendiente). **Esperar aprobación del dueño antes de la siguiente fase.**
- `npm audit` en cada fase. Sin paquetes innecesarios. Gestor de paquetes: **npm**.
- No hacer commit de `.env*`, llaves, ni credenciales. Commits solo cuando el dueño lo pida o al cerrar fase en su rama.

## Comandos

- `npm run emulators` — emulador de Auth (9099) y Firestore (8080) con el proyecto `demo-williams-bar`; luego `npm run dev`. Las variables del emulador están en `.env.development` (sin secretos).
- `npm test` — typecheck + lint + unitarias + integración (emulador) + e2e. Debe pasar completo antes de cerrar una fase.
- Si `npm run dev` recarga la página sin parar después de cambiar código, borre `.next/dev` (caché de desarrollo desfasada); `test:e2e` ya lo hace antes de correr.
- Por separado: `test:unit`, `test:integration` y `test:e2e` (Playwright, Chromium; ambos levantan el emulador solos con `emulators:exec`, no los corra sin él). Las pruebas comparten emulador: un solo worker.
- `npm run admin:crear -- --name "Nombre" --user usuario` — crea el primer administrador (una sola vez; pide la clave oculta; en proyecto real exige escribir el ID para confirmar). Lee `.env.local`.
- Local con datos: `npm run emulators` en una terminal y `npm run dev` en otra; crear usuarios de prueba con `admin:crear` apuntando al emulador (`FIRESTORE_EMULATOR_HOST` y `FIREBASE_AUTH_EMULATOR_HOST` definidos).
- Las variables `NEXT_PUBLIC_*` se incluyen **al compilar**: en Vercel deben existir antes del build.
- Estructura: `src/app` (páginas y rutas), `src/lib` (código compartido), `src/server` (solo servidor: Admin SDK), `tests/{unit,integration,e2e}`.
- `overrides` en `package.json` fuerza `@grpc/grpc-js` ≥1.14.7 (el SDK de navegador de Firebase fija una versión vulnerable). Revisar al actualizar `firebase`.
- `overrides` también fuerza `jose` 5 dentro de `jwks-rsa`: Vercel no permite `require()` de módulos solo-ESM y con jose 6 toda ruta privada respondía 500. Lo vigila `tests/unit/vercel-runtime.test.ts`.

## Stack

| Pieza | Elección |
|---|---|
| UI | React + CSS propio copiado del prototipo (sin librerías de componentes) |
| Fuentes | Bricolage Grotesque (títulos) e Inter (texto) con `next/font` |
| Auth | Firebase Authentication; usuario → `usuario@williamsbar.internal`; clave mínimo 8 caracteres |
| Roles | Custom claims en el token, puestos solo por el servidor; nadie cambia su propio rol |
| BD | Cloud Firestore (suscripciones en tiempo real + transacciones) |
| Servidor | Rutas de Next.js con Firebase Admin SDK |
| Validación | Zod en cada dato que entra al servidor |
| Pruebas | Vitest, emulador de Firebase, Playwright (flujos con dos sesiones a la vez) |
| Exportes | pdf-lib (PDF), ExcelJS (Excel), generados en el servidor |

## Modelo de datos (separado por quién lo lee)

- Admin y empleados leen: `products`, `accounts`, `accounts/{id}/items`, `accounts/{id}/payments`.
- **Solo admin**: `productCosts`, `ledger`, `expenses`, `shifts`, `settings/app`, `auditLog`, y `users` (cada quien lee el suyo).
- Los costos y el dinero **nunca** van en documentos que lean empleados (las reglas no ocultan campos sueltos).
- Cerveza/refresco/comida: existencias en unidades enteras (cajas = unidades ÷ unidades por caja; 24 por caja en cerveza y refresco).
- Licor: **un solo producto**, llevado **por botellas** (decisión del dueño, 2026-11-26; reemplaza los mililitros del plan: no saben cuánto lleva cada trago). Por dentro `stock` = botellas × `bottleMl` para no migrar datos. Trago pequeño ₡1.500, grande ₡2.000. **Un trago no rebaja existencias** (solo exige que quede alguna botella). El administrador usa "Botella terminada" (dos toques): rebaja una y suma el costo completo de la botella a Ganancias ese día (`ledger` `type: "bottle"`). −/+ y el conteo solo corrigen, sin dinero. La venta de un trago guarda `cost: 0`.
- Precios base: cerveza ₡1.300, refresco ₡1.000, comida ₡2.000.
- Cada consumo congela precio y costo del momento. Cada venta y pago guarda el **día de trabajo** (hora de corte, hora de Costa Rica).
- Ganancias y Reportes se calculan desde `ledger`, nunca desde las cuentas. Borrar una cuenta no cambia ingresos. Las cuentas no se borran de la base.
- Todas las fechas las pone el servidor.

## Reglas de negocio (cada una con prueba)

- **Inventario:** estados Disponible / Bajo (≤5 unidades; ≤3 en comidas) / Agotado. Sumar/restar 1, sumar caja, escribir conteo físico, crear productos, cambiar precios. Catálogo inicial: 11 cervezas, 6 licores, 6 refrescos, 7 comidas, todo en 0.
- **Clientes:** cuenta con nombre (puede repetirse otro día; se distingue por fecha/hora y quién abrió). Anotar rebaja existencias en la misma transacción; sin existencias → rechazo y "Agotado". Quitar devuelve existencias. Pago: vacío = todo lo que debe; con monto = esa parte; nunca más que el saldo (validado en la transacción). Cerrar cobra el pendiente. Cerrada no admite consumos; se puede reabrir. Eliminar con confirmación en dos pasos y los pagos quedan en `ledger`. Las cerradas y pagadas dejan de mostrarse al cambiar el día de trabajo; las abiertas o con saldo siguen.
- **Ganancias (día/mes):** ingresos = pagos del período; costos de compra = costo de lo vendido (caja de cerveza ₡20.000 ÷ 24; licor = costo de las botellas terminadas); gastos fijos del mes (alquiler, luz, agua, internet; en vista diaria la parte del día); empleados a ₡1.800/hora (editable); otros gastos. **Neta = ingresos − costos − gastos.**
- **Reportes:** mismo detalle que Ganancias, exportable a PDF y Excel; totales iguales a la pantalla.
- **Usuarios:** crear (nombre, usuario, clave, rol), cambiar clave, cambiar rol, eliminar con confirmación. Varios admins permitidos; nadie se elimina a sí mismo; siempre queda al menos un admin. Eliminado = desactivado en Firebase + sesiones revocadas al instante.

## Usuarios y sesiones (fase 2, ya implementado)

- Rutas: `GET /api/me` (cualquier activo), `GET/POST /api/users`, `PATCH/DELETE /api/users/[uid]` (solo admin). Todas con `route()` de `src/server/route.ts`: token (verificado con revocación) → documento `users/{uid}` activo → **rol del documento, no del token** → Zod → transacción.
- Usuario: 3–30 caracteres `[a-z0-9._-]`, en minúsculas; clave 8–128. Cuenta de Auth `usuario@williamsbar.internal`, claim `{role}`, documento `users/{uid}` `{name, username, role, active, createdAt}`.
- "Eliminar" = `active:false` + cuenta desactivada + sesiones revocadas; el usuario queda reservado (no se puede recrear el mismo usuario).
- Nadie cambia su propio rol ni se elimina a sí mismo. La comprobación "el actor sigue siendo admin activo" se repite **dentro** de la transacción (dos admins que se eliminan a la vez: solo uno pasa).
- Cambiar rol o clave de otra persona revoca sus sesiones (vuelve a entrar). La clave nunca se guarda ni va a `auditLog`.
- Cliente: `AuthProvider` (Firebase Auth, sesión de pestaña `browserSessionPersistence`) comprueba `/api/me` cada 10 s y ante cualquier 401 cierra la sesión. Pantallas en `src/app/(app)/*`; la guardia por rol del layout es solo comodidad, la protección real es servidor + reglas (fase 3).
- Las pruebas de ruta usan tokens reales del emulador (`tests/helpers/emulator.ts`).

## Datos y reglas (fase 3)

- Con el emulador encendido, cargue el menú inicial con `npx tsx --env-file=.env.development scripts/seed-catalog.ts`. Para un proyecto real, `npm run catalogo:cargar -- ID_DEL_PROYECTO` usa las credenciales de `.env.local`. Es una carga manual. Repetirla solo crea documentos faltantes y conserva los conteos y precios editados.
- Los 30 productos empiezan en cero. Los costos privados en `productCosts` indican la base (caja, botella o unidad). Un costo pendiente es `null`.
- El día de trabajo corta a medianoche en `America/Costa_Rica`. Las colecciones de movimientos se crean con la primera operación. Los índices cubren productos por categoría y nombre, cuentas por estado y apertura, y movimientos del libro por tipo y día de trabajo.

## Inventario (fase 4)

- Inventario lee `products` y `productCosts` en tiempo real. En desarrollo, Next.js comparte la dirección local de `FIRESTORE_EMULATOR_HOST` con el navegador para conectarlo al emulador. El catálogo sigue siendo una carga manual.
- `POST /api/products` crea un producto y `PATCH /api/products/[id]` ajusta existencias, precios y costos, y registra la botella terminada. Ambas rutas exigen administrador activo y registran la operación en `auditLog` en la misma transacción.
- Enter o salir del campo guarda el conteo y el precio. Escape cancela la edición. El conteo físico se valida contra las existencias que estaban visibles al comenzar la edición. Los licores se cuentan en botellas enteras.

## Concurrencia

- Cada operación de venta es una transacción atómica. Dos pedidos de la última unidad → uno pasa, otro recibe "Agotado".
- Las operaciones llevan el **id** de la cuenta (no el nombre) y una **llave de idempotencia**; repetida = no se aplica dos veces.
- Cuenta cerrada por otro mientras se anota → rechazo con aviso "La cuenta ya se cerró".
- Sin internet → mostrar "Sin conexión" y bloquear ventas y pagos. No se encolan ventas.

## Clientes (fase 5)

- `POST /api/accounts` abre una cuenta. `PATCH /api/accounts/[id]` anota o quita consumos, registra pagos, y cierra, reabre o elimina la cuenta. Cada escritura verifica al usuario activo, usa la llave de la solicitud para evitar duplicados y registra el cambio en `auditLog`.
- Cada servicio guarda un documento en `accounts/{id}/items` con precio, variante, cantidad de inventario rebajada y persona que lo anotó. El costo congelado queda en `ledger`. Quitar el servicio lo marca como removido, devuelve exactamente las unidades o ml originales y registra una reversión con el importe y costo de la venta original. Cuando el costo real está pendiente se guarda `null`.
- En `ledger`, `type: "payment"` registra ingresos por pago y `type: "sale"` registra el importe y costo del consumo. Las reversiones de venta llevan valores negativos en el día de la corrección y el campo `originalWorkDay`. Eliminar una cuenta la oculta y conserva sus documentos, inventario ya consumido y movimientos del libro.
- El reloj de `GET /api/accounts/clock` permite que la pantalla cambie de día según la hora del servidor. La consulta `visibleThrough >= workDay` mantiene abiertas de cualquier día y omite eliminadas o cerradas y pagadas de días previos.
- Quitar un consumo requiere que el total restante cubra los pagos registrados.

## Ganancias (fase 6)

- `GET /api/profits?period=day|month&date=AAAA-MM-DD|AAAA-MM` lee el período para un administrador. Si se omite la fecha usa el día de trabajo del bar. `readProfits` y `summarizeProfits` entregan el mismo conjunto de totales, pagos, costos, gastos y horas que se usará para los reportes.
- Ingresos suman pagos del libro. Costos suman ventas y reversiones por la fecha en que se registraron, con su costo congelado. Cuando hay movimientos con costo pendiente se avisa en pantalla. Los subtotales se expresan en colones, redondeados a céntimos después de sumar los costos de cada categoría y prorratear los gastos fijos.
- `POST /api/profits` guarda el monto fijo del mes, la tarifa, las horas o los otros gastos. Los fijos viven en `expenses/fixed-AAAA-MM`, los otros gastos en `expenses` con `type: "other"` y las horas en `shifts`. Los turnos conservan la tarifa vigente cuando se registran. Cada cambio queda en `auditLog`.

## Reportes (fase 7)

- Ganancias y Reportes comparten el selector de período de la sesión. `GET /api/reports` usa el mismo cálculo que Ganancias y devuelve las filas y su revisión. El PDF y el Excel se generan en el servidor con ese mismo detalle.
- Descargar requiere `format=pdf|xlsx` y la `revision` de la vista. Si los datos cambian entre consulta y descarga, el servidor responde 409 y la app actualiza el reporte.
- PDF usa formatos de página carta y la moneda CRC. Los caracteres que la fuente PDF no admite se muestran como `?`. Excel guarda los montos como números y los nombres como texto.
- El override de npm limita la actualización de `uuid` a la dependencia de ExcelJS. Se puede revisar al actualizar ExcelJS.

## Seguridad

- Reglas de Firestore: toda escritura negada; lectura según rol y solo usuarios activos. Se prueban en el emulador con casos de ataque: empleado leyendo `ledger`, empleado escribiendo `products`, sin sesión leyendo cuentas, usuario desactivado con token viejo.
- Primer administrador: **solo** por script local (`scripts/`), nunca por pantalla. La pantalla "Crear administrador" del prototipo NO existe.
- App Check con reCAPTCHA Enterprise protege las rutas privadas. El servidor comprueba el token y el ID de la app web. El proyecto `demo-` con ambos emuladores en loopback sirve para pruebas locales.
- Para desplegar, registrar la app web con reCAPTCHA Enterprise y configurar `NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` antes de compilar. Probar el inicio de sesión, la API y una lectura de Firestore desde el dominio desplegado, revisar las métricas y activar la aplicación obligatoria de App Check para Cloud Firestore en Firebase. [Guía de registro](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider) · [Activación](https://firebase.google.com/docs/app-check/enable-enforcement)
- La CSP usa un nonce por documento. HSTS se envía en producción y Vercel redirige HTTP a HTTPS. Las rutas privadas responden con `Cache-Control: no-store`. [HTTPS en Vercel](https://vercel.com/docs/cdn-security/encryption)
- Las cuotas compartidas en `_rateLimits` son 120 peticiones por minuto por persona y 12 exportaciones por minuto por persona. Firestore reserva los permisos antes de que cada instancia los use. Las reglas mantienen los contadores privados, y los cuerpos JSON tienen un máximo de 16 KiB.
- Las ventas, pagos, cierres, eliminaciones y cambios de usuario conservan su registro en `auditLog`. La sesión de una pestaña se cierra después de 30 minutos de inactividad. La última actividad se conserva al recargar la misma pestaña, y las comprobaciones automáticas de sesión no reinician el plazo.

## Diseño: igual al prototipo

- Copiar **valores exactos** (CSS, colores, tiempos, curvas, SVG). No redondear, no "mejorar".
- Bloque `<style>` del prototipo → CSS global (`.glass`, `.btn`, `.pill`, `.chip`, `.inp`, `.pick`, `.ccard`, `.rr`, keyframes, etc.). Acento `#e5a85f`, texto `#f7efe6`, fondo `#0b0806`, tres orbes animadas.
- Animaciones: tarjeta de login, botella que se destapa ("¡Pura vida!"), tapa que se cierra ("¡Hasta luego!"), entrada escalonada al cambiar pestaña/categoría (`swapA`/`swapB`), brillo al pasar el mouse, `prefers-reduced-motion`.
- Pestañas en este orden: Inventario, Clientes, Ganancias, Reportes, Usuarios. Textos en español, los mismos del prototipo.
- Dejar lista la capa de foto de fondo (el dueño la entrega después). Botones y campos reales; funciona en teléfono.
- **Único cambio permitido** respecto al prototipo: login contra Firebase; licores anotados como trago pequeño/grande (un producto por licor); productos agotados no anotables; avisos nuevos ("Agotado", "Sin conexión", "La cuenta ya se cerró").
- **CSS:** `src/app/globals.css` es copia generada del `<style>` del prototipo (`npm run design:css`); no se edita a mano. Lo propio va en `src/app/extras.css` (acento, `--bg-image`, reduced-motion). `tests/unit/css-fidelity.test.ts` exige que la copia sea idéntica. Únicas diferencias permitidas, ya aplicadas: fuentes de `next/font` antepuestas con `var(--font-*)`, y `-webkit-backdrop-filter` antes que `backdrop-filter` en `.glass` (con el orden original Lightning CSS de Next descarta la versión sin prefijo y Chrome pierde el desenfoque).
- **Estilos en línea del prototipo:** se pegan tal cual con `s("...")` (`src/lib/style.ts`) en vez de retraducirlos. Alturas `1000px` del lienzo del prototipo → `100dvh`.
- **Foto del bar:** guardar `public/fondo-bar.jpg` y poner `--bg-image: url(/fondo-bar.jpg)` en `extras.css`. La capa y el oscurecido ya existen.
- **Movimiento reducido:** el prototipo deja la capa de la botella opaca encima de todo; `extras.css` la oculta (`.ov{display:none}`).
- **Vista de comparación:** `/design/componentes` (muestrario con el marcado exacto del prototipo). Da 404 en producción.
- El prototipo hace en el navegador cosas que aquí van al servidor (hash de clave, localStorage, PDF/Excel manual, creación del admin): no se copian, se reemplazan por lo que dice el plan.
