# Pedidos desde la carta por WhatsApp — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** El cliente arma su pedido en `carta.html` y lo manda completo al WhatsApp del negocio.

**Architecture:** Lógica pura en `js/pedido.js` (estado, guardar, validar, armar el mensaje), sin DOM ni red. La vista en `js/pedido-vista.js` (botones "+", barra, `<dialog>` de tamaño y de "Tu pedido"). `carta.js` solo agrega el botón "+" y avisa a la vista. El pedido vive en `localStorage`; no se toca Supabase.

**Tech Stack:** HTML, CSS y JavaScript (módulos ES) sin frameworks; pruebas con Playwright y axe-core.

**Spec:** `docs/superpowers/specs/2026-12-17-pedidos-whatsapp-design.md`

## Global Constraints

- Número: `527712211301`; enlace `https://wa.me/527712211301?text=` + `encodeURIComponent(mensaje)`.
- Clave de `localStorage`: `brisas-pedido`.
- Horario: abierto de 9:00 a 18:59 en `America/Mexico_City`, todos los días.
- Pago a domicilio: `efectivo` | `transferencia`. Al recoger: `efectivo` | `tarjeta`. Sucursales: `Cubitos` | `Plutarco`.
- Texto del envío (solo a domicilio), exacto: "Sin costo dentro de la misma colonia. Para otras zonas, el costo depende de la distancia; te lo confirmamos por WhatsApp junto con el total de tu pedido."
- Ninguna cantidad de envío ni cargo de +$5 en ningún lugar del sitio.
- Movimiento: solo `transform`/`opacity`; `--ease-out` y `--ease-in-out` de `tokens.css`; hover dentro de `(hover:hover) and (pointer:fine)`; con movimiento reducido solo fundidos; nada pulsa ni se mueve solo.
- Textos con `textContent`, nunca `innerHTML` con datos.
- Botones táctiles ≥ 44×44 px; foco visible dorado de 3 px como el resto del sitio.

## Review Focus

1. `localStorage` con datos rotos o de otra versión → el pedido empieza vacío, sin error (prueba en Tarea 1).
2. `localStorage` bloqueado (modo privado estricto) → el pedido funciona en memoria, sin error (Tarea 1).
3. Notas o direcciones con `&`, `#`, `?`, saltos de línea o emoji → llegan íntegras a WhatsApp (Tarea 1).
4. Pedido donde todo quedó "Ya no está en la carta" → no se puede enviar y lo dice (Tarea 3).
5. El cliente niega el permiso de ubicación → aviso amable y puede enviar igual (Tarea 3).

---

### Tarea 1: Lógica del pedido (`js/pedido.js`)

**Files:**
- Create: `js/pedido.js`
- Test: `pruebas/pedido-logica.js` (Playwright: `page.evaluate(() => import("/js/pedido.js"))` en `carta.html`, como `validarPrecios`)

**Interfaces:**
- Produces (todas puras; las que cambian el pedido regresan uno nuevo):
  - Tipos: `Linea = {clave, nombre, tamano: string|null, precio: number, cantidad: number, nota: string, noDisponible?: true}`; `Entrega = {modo: "domicilio"|"recoger", nombre, direccion, referencias, ubicacion: string|null, pago, pagaCon: string, sucursal: string|null}`; `Pedido = {lineas: Linea[], entrega: Entrega}`.
  - `claveDe(platillo: {id?, nombre}, tamano: string|null): string` → `"id:12|Mediano"` o `"nombre:Empanada de camarón|"`.
  - `pedidoVacio(): Pedido` (entrega por defecto: domicilio, efectivo).
  - `cargarPedido(almacen = localStorage): Pedido` / `guardarPedido(pedido, almacen = localStorage): void`.
  - `agregar(pedido, {clave, nombre, tamano, precio}, cantidad = 1): Pedido` (si la clave existe, suma).
  - `cambiarCantidad(pedido, clave, cantidad): Pedido` (entre 1 y 99).
  - `quitar(pedido, clave): Pedido`; `ponerNota(pedido, clave, nota): Pedido`; `vaciar(pedido): Pedido` (borra líneas, conserva entrega).
  - `cuenta(pedido): {platillos: number, subtotal: number}` (ignora `noDisponible`).
  - `sincronizar(pedido, carta): Pedido` (carta con la forma de `cargarCarta()`; actualiza precio o marca `noDisponible`).
  - `revisarEnvio(pedido): {ok: true} | {ok: false, campo: string, mensaje: string}`.
  - `armarMensaje(pedido): string`; `enlaceWhatsApp(pedido): string`.
  - `estaAbierto(fecha = new Date()): boolean`.

- [ ] **Step 1: Escribir la prueba** con estos casos:
  - `claveDe({id: 12, nombre: "X"}, "Mediano") === "id:12|Mediano"`; `claveDe({nombre: "Empanada de camarón"}, null) === "nombre:Empanada de camarón|"`.
  - Agregar la misma clave dos veces → 1 línea con cantidad 2; `cuenta` → `{platillos: 2, subtotal: 2 × precio}`.
  - `cambiarCantidad(…, 0)` → 1; `(…, 150)` → 99.
  - `guardarPedido` + `cargarPedido` con un almacén falso (objeto con `getItem/setItem`) regresa lo mismo.
  - `cargarPedido` con `"{roto"` y con `'{"version":0}'` → `pedidoVacio()`; con un almacén cuyo `getItem` lanza error → `pedidoVacio()` sin lanzar. *(Review Focus 1 y 2)*
  - `sincronizar`: precio viejo 40 → nuevo 48; platillo que ya no existe → `noDisponible: true` y fuera de `cuenta`.
  - `revisarEnvio`: sin líneas → `{ok:false, campo:"lineas"}`; solo líneas `noDisponible` → `{ok:false, campo:"lineas", mensaje: "Ninguno de tus platillos está disponible ahora."}`; domicilio sin nombre → campo `"nombre"`; sin dirección → `"direccion"`; recoger sin sucursal → `"sucursal"`; completo → `{ok:true}`.
  - `armarMensaje` a domicilio contiene, en orden: `"*PEDIDO – Las Brisas del Güero*"`, `"2 × Cóctel de camarón (Mediano) — $270"`, `"   Nota: sin cebolla"`, `"*Subtotal: $318*"`, `"Envío: por confirmar"`, `"*ENTREGA A DOMICILIO*"`, `"Ubicación: https://maps.google.com/?q="`, `"Pago: efectivo (paga con $500)"`, `"Te confirmamos el total por WhatsApp."`. Sin ubicación → sin renglón "Ubicación". Recoger → `"*PASA A RECOGER*"`, `"Sucursal: Plutarco"`, sin "Envío".
  - `decodeURIComponent` del `text` de `enlaceWhatsApp` es idéntico a `armarMensaje` con una nota `"sin cebolla & sin #picante? 🌶️\nporfa"`. *(Review Focus 3)*
  - `estaAbierto(new Date("2026-12-17T14:59:00Z"))` → `false` (8:59 en CDMX); `"…T15:00:00Z"` → `true`; `"…T00:59:00Z"` (18:59) → `true`; `"…T01:00:00Z"` (19:00) → `false`.
- [ ] **Step 2: Correrla.** `node pruebas/pedido-logica.js` → FALLA (no existe `js/pedido.js`).
- [ ] **Step 3: Implementar `js/pedido.js`** con las firmas de arriba. Guardar `{version: 1, lineas, entrega}`; `cargarPedido` acepta solo `version === 1`. Hora con `Intl.DateTimeFormat("es-MX", {timeZone: "America/Mexico_City", hour: "numeric", hourCycle: "h23"})`. Precios con el mismo formato `$270` (sin decimales).
- [ ] **Step 4: Correrla.** → `Todo bien`.
- [ ] **Step 5: Commit** «Pedido: lógica para armar el pedido y el mensaje de WhatsApp».

### Tarea 2: Agregar desde la carta (botón "+", ventana de tamaño, barra)

**Files:**
- Create: `js/pedido-vista.js`, `css/pedido.css`
- Modify: `js/carta.js` (botón "+" en `crearPlatillo`), `carta.html` (barra, `<dialog>` de tamaño, región `role="status"`, enlace a `pedido.css`)
- Test: `pruebas/pedido.js`

**Interfaces:**
- Consumes: todo lo de Tarea 1.
- Produces: `iniciarPedido(carta): void` (exportada de `pedido-vista.js`; `carta.js` la llama al terminar de dibujar) y `pedirAgregar(platillo, tamanos: string[], boton: HTMLElement): void` (el "+" la llama). Atributos para pruebas: `[data-agregar-platillo]`, `[data-dialogo-tamano]`, `[data-barra-pedido]`, `[data-barra-cuenta]`, `[data-anuncio-pedido]`.

- [ ] **Step 1: Escribir la prueba** (390×844, servidor 8765):
  - Cada `.renglon` tiene un `[data-agregar-platillo]` con nombre accesible "Agregar <nombre>"; hay 150.
  - Sin pedido, la barra está oculta.
  - "+" de "Empanada de camarón" → no abre ventana; barra visible con "1 platillo · $48"; el anuncio dice "Se agregó Empanada de camarón".
  - "+" de "Cóctel de camarón" (con tamaños) → abre `[data-dialogo-tamano]` con 3 opciones y precios; elegir Mediano, cantidad 2, "Agregar · $270" → barra "3 platillos · $318".
  - Escape en la ventana de tamaño no agrega nada; el foco regresa al "+".
  - Recargar la página → la barra sigue con "3 platillos · $318".
  - Con `*.supabase.co` bloqueado (respaldo sin ids): agregar funciona y la clave empieza con `"nombre:"`.
  - La barra no tapa el último renglón de la carta (al bajar hasta el fondo, el último precio queda arriba de la barra).
- [ ] **Step 2: Correrla.** → FALLA.
- [ ] **Step 3: Implementar.** "+" redondo junto al precio; un solo precio → agrega directo (también si la categoría tiene tamaños pero el platillo un solo precio). Ventana de tamaño = mismo patrón `<dialog>` del panel (radios con precio, cantidad − 1 +, botón con total). Barra fija abajo, entra deslizándose (`transform`) la primera vez; el contador rebota (`scale`) al agregar; padding inferior en `.carta` igual a su alto.
- [ ] **Step 4: Correrla** junto con `pruebas/carta-datos.js`. → `Todo bien` en ambas.
- [ ] **Step 5: Commit** «Pedido: agregar platillos desde la carta».

### Tarea 3: Ventana "Tu pedido" y envío por WhatsApp

**Files:**
- Modify: `js/pedido-vista.js`, `css/pedido.css`, `carta.html` (`<dialog data-dialogo-pedido>`)
- Test: `pruebas/pedido.js` (secciones nuevas)

**Interfaces:**
- Consumes: Tareas 1 y 2.
- Produces: atributos `[data-dialogo-pedido]`, `[data-linea]`, `[data-mas]`, `[data-menos]`, `[data-quitar]`, `[data-nota]`, `[name="modo"]`, `#pedido-nombre`, `#pedido-direccion`, `#pedido-referencias`, `[data-ubicacion]`, `[name="pago"]`, `#pedido-paga-con`, `[name="sucursal"]`, `[data-aviso-envio]`, `[data-aviso-cerrado]`, `[data-mensaje-pedido]`, `[data-enviar-pedido]`, `[data-pedido-nuevo]`.

- [ ] **Step 1: Escribir la prueba:**
  - "Ver pedido" abre la ventana; − / + cambian cantidad y subtotal; "−" en 1 se queda en 1; "Quitar" borra la línea; la nota se guarda al recargar.
  - Los botones de cantidad se llaman "Quitar uno de <nombre>" / "Agregar uno de <nombre>".
  - Quitar la última línea con la ventana abierta → muestra "Aún no agregas platillos" y un botón "Ver la carta" que la cierra; la barra se oculta.
  - Domicilio muestra `[data-aviso-envio]` con el texto exacto de Global Constraints; Recoger lo oculta y muestra sucursal y pago con "Tarjeta" (sin "Transferencia"); Domicilio muestra "Transferencia" (sin "Tarjeta").
  - Enviar sin nombre → `[data-mensaje-pedido]` lo dice y el foco va a `#pedido-nombre`; no se abre WhatsApp.
  - Con todo lleno: interceptar `window.open` (`page.addInitScript` que guarda la URL) → la URL empieza con `https://wa.me/527712211301?text=` y su texto decodificado es igual a `armarMensaje` del pedido; después aparece `[data-pedido-nuevo]`, que al tocarlo deja la barra oculta.
  - Ubicación con permiso (`context.grantPermissions(["geolocation"])` + `setGeolocation`) → "Ubicación agregada ✓" y el mensaje lleva el enlace; sin permiso → aviso amable y se puede enviar. *(Review Focus 5)*
  - Pedido con un platillo marcado `noDisponible` (sembrar `localStorage` con un nombre que no existe) → la línea dice "Ya no está en la carta"; si es la única, enviar muestra "Ninguno de tus platillos está disponible ahora." *(Review Focus 4)*
  - Fuera de horario (`page.clock.setFixedTime("2026-12-17T03:00:00Z")`) → `[data-aviso-cerrado]` visible y enviar sigue funcionando; en horario, oculto.
  - axe sin errores con la ventana abierta (390 y 1440), y sin desborde a 320 px.
- [ ] **Step 2: Correrla.** → FALLA.
- [ ] **Step 3: Implementar.** Celular: la ventana sube desde abajo (ease-in-out, ~300 ms); ≥ 48rem: panel a la derecha que entra de lado. `autocomplete="name"` y `"street-address"`; `inputmode="numeric"` en "¿Con cuánto pagas?". Cada cambio llama `guardarPedido`. Enviar usa `window.open(enlace, "_blank")`.
- [ ] **Step 4: Correrla** con todas las pruebas de la carta. → `Todo bien`.
- [ ] **Step 5: Commit** «Pedido: ventana del pedido y envío por WhatsApp».

### Tarea 4: Quitar el +$5, README y publicar

**Files:**
- Modify: `index.html` y `carta.html` (pie: borrar `<li>Para llevar: +$5 por platillo</li>`), `carta.html` (borrar el aviso "Para llevar"), `README.md`

- [ ] **Step 1:** Prueba rápida en `pruebas/pedido.js`: ni `index.html` ni `carta.html` contienen `"$5"` ni `"Para llevar"`. Correrla → FALLA.
- [ ] **Step 2:** Borrar esos textos. Correrla → ✓.
- [ ] **Step 3:** README: sección "Pedidos por WhatsApp" (cómo funciona, qué llega al negocio, que el envío y el total se confirman por WhatsApp) y los archivos nuevos en "Estructura" y "Pruebas".
- [ ] **Step 4:** Correr todas las pruebas, axe (`index`, `carta`) y capturas de la barra y la ventana en celular y computadora; revisarlas.
- [ ] **Step 5:** Commit «Pedido: quitar cargo para llevar y documentar», push, y revisar en el sitio publicado que la carta agrega y abre WhatsApp.
