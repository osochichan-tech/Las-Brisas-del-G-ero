# Pedidos desde la carta por WhatsApp — Diseño

**Fecha:** 2026-12-17 · **Estado:** aprobado por Christian (enfoque A)

## Para qué

Hoy el cliente que quiere pedir manda un WhatsApp y los dueños le preguntan
platillo por platillo. Con esto, el cliente arma su pedido en la carta de la
página y lo manda **ya completo y ordenado** al WhatsApp del negocio
(771 221 1301): qué platillos, tamaños, cantidades, notas, si es a domicilio o
para recoger, la dirección con ubicación y cómo va a pagar.

Los dueños ya hacen envíos: si el cliente está cerca, un trabajador lo lleva;
si está lejos, mandan un taxi. El dueño **reenvía** el mensaje al repartidor.

Éxito = los pedidos llegan claros a la primera, el repartidor llega sin
perderse y el cliente sabe cuánto lleva antes de enviar.

## Metas

- Agregar platillos desde la carta, eligiendo tamaño cuando tenga varios.
- Ver y cambiar el pedido: cantidades, quitar, notas.
- Elegir **A domicilio** o **Paso a recoger** y llenar los datos de cada uno.
- Abrir WhatsApp con el mensaje escrito; el cliente solo toca "Enviar".
- El pedido no se pierde si el cliente cierra la página.

## No metas (por ahora)

- Pago en línea, cuentas de cliente, historial de pedidos en el panel.
- Ingredientes u opciones (sin aguacate, etc.): van en la nota del platillo
  o se platican por WhatsApp.
- Calcular el costo de envío: lo deciden los dueños al ver la ubicación.
- Botones "Pedir" de "Lo más pedido" en el inicio: siguen como están
  (abren WhatsApp directo).

## Anti-metas (sería un fracaso aunque funcione)

- Que la página prometa un precio o un tiempo que el negocio no cumpla.
- Que el pedido llegue incompleto o desordenado y haya que preguntar todo.
- Que estorbe a quien solo quiere ver la carta (la barra no tapa platillos).
- Inventar textos de precios o reglas que los dueños no dieron.

## Reglas del negocio (dadas por Christian / los dueños)

- **Envío** (solo si elige A domicilio): sin costo en la misma colonia (unos
  5 minutos caminando); más lejos, depende de la distancia. **La página no
  muestra cantidades.** Texto acordado:
  > **Envío.** Sin costo dentro de la misma colonia. Para otras zonas, el costo
  > depende de la distancia; te lo confirmamos por WhatsApp junto con el total
  > de tu pedido.
- **Pago a domicilio:** efectivo (el cliente le paga todo al repartidor; se le
  pregunta "¿con cuánto pagas?" para llevar cambio) o transferencia (los dueños
  mandan sus datos y el total final por WhatsApp). **Sin tarjeta a domicilio.**
- **Pago al recoger:** efectivo o tarjeta en el local.
- **Se quita el cargo de +$5 por platillo para llevar** en todo el sitio: pie de
  página (inicio y carta) y el aviso "Para llevar" de la carta.
- Horario: todos los días, 9 am a 7 pm.

## Enfoques considerados

- **A) Todo en la página (elegido).** El pedido vive en el navegador del
  cliente (`localStorage`) y sale como mensaje de WhatsApp. Los dueños trabajan
  igual que hoy. Sin cambios en la base de datos.
- **B) Además guardar cada pedido en Supabase y listarlo en el panel.**
  Descartado por ahora: obliga a dejar que cualquier visitante escriba en la
  base de datos (spam, pedidos falsos), los dueños revisarían dos lugares, y
  hoy no lo necesitan. Se puede sumar después encima de A.

## Lo que ve el cliente (carta.html)

**En cada renglón de la carta** un botón **"+"** (44×44 px) junto al precio;
su nombre accesible: "Agregar Empanada de camarón".

- Platillo de un solo precio → se agrega directo (cantidad 1, o +1 si ya está).
- Platillo con varios precios → abre la **ventanita de tamaño**:

```
┌───────────────────────────────┐
│ Cóctel de camarón          ✕  │
│ Elige el tamaño               │
│ ( ) Chico ............ $105   │
│ (•) Mediano .......... $135   │
│ ( ) Grande ........... $175   │
│ Cantidad   [ − ]  1  [ + ]    │
│ [ Agregar · $135 ]            │
└───────────────────────────────┘
```

**Barra del pedido** fija abajo, aparece al agregar el primer platillo:

```
┌───────────────────────────────┐
│ 🧾 3 platillos · $398  Ver pedido → │
└───────────────────────────────┘
```

Al agregar, la barra hace un pequeño rebote del contador (transform) y se
anuncia "Se agregó Cóctel de camarón (Mediano)" para lector de pantalla.

**Ventana "Tu pedido"** (`<dialog>`; en celular sube desde abajo y ocupa casi
toda la pantalla, en computadora es un panel a la derecha):

```
Tu pedido                                  ✕
───────────────────────────────────────────
Cóctel de camarón · Mediano        $270
[ − ] 2 [ + ]   Nota (opcional) [________]   Quitar
Empanada de camarón                $48
[ − ] 1 [ + ]   Nota (opcional) [________]   Quitar
───────────────────────────────────────────
¿Cómo lo quieres?
(•) A domicilio   ( ) Paso a recoger

 A domicilio:
  Nombre *            [__________]
  Dirección *         [__________]  (calle, número y colonia)
  Referencias         [__________]  (casa azul, junto a la tienda…)
  [📍 Compartir mi ubicación]  → "Ubicación agregada ✓" / error claro
  Pago: (•) Efectivo  ( ) Transferencia
        ¿Con cuánto pagas? [$____] (opcional)
  Envío. Sin costo dentro de la misma colonia. Para otras zonas…

 Paso a recoger:
  Nombre *            [__________]
  Sucursal *  ( ) Cubitos  ( ) Plutarco
  Pago: (•) Efectivo  ( ) Tarjeta

Subtotal                            $318
[ Enviar pedido por WhatsApp ]
Se abrirá WhatsApp con tu pedido escrito. Solo tienes que tocar Enviar.
```

- "−" en cantidad 1 no baja a 0 (para eso está "Quitar").
- Campos obligatorios marcados; al enviar con faltantes: mensaje claro y foco
  en el primero que falta. Nada se manda incompleto.
- **Fuera de horario** (antes de 9 am o desde 7 pm, hora de Pachuca) aparece
  arriba del botón: "En este momento estamos cerrados. Abrimos todos los días
  de 9 am a 7 pm; puedes enviar tu pedido y te respondemos al abrir." El botón
  sigue funcionando.
- Pedido vacío: "Aún no agregas platillos" + botón "Ver la carta" que cierra.

## El mensaje de WhatsApp

Arriba lo de cocina, abajo lo del repartidor (para que el dueño pueda
reenviarlo completo). Ejemplo a domicilio:

```
🦐 *PEDIDO – Las Brisas del Güero*

2 × Cóctel de camarón (Mediano) — $270
1 × Empanada de camarón — $48
   Nota: sin cebolla

*Subtotal: $318*
Envío: por confirmar

📍 *ENTREGA A DOMICILIO*
Nombre: Ana López
Dirección: Calle Hidalgo 12, col. Centro
Referencias: casa azul, junto a la tienda
Ubicación: https://maps.google.com/?q=20.1234,-98.7321
Pago: efectivo (paga con $500)
```

Para recoger, el bloque de abajo es "🏪 *PASA A RECOGER* · Sucursal: Plutarco ·
Nombre · Pago". Se abre con `https://wa.me/527712211301?text=…`
(`encodeURIComponent`). Al enviar, el pedido **no** se borra solo; la ventana
muestra "¿Ya lo enviaste? [Empezar un pedido nuevo]" para que el cliente decida.

## Cómo se guarda (decisiones de Claude)

- `localStorage` clave `brisas-pedido`: líneas
  `{clave, nombre, tamano|null, precio, cantidad, nota}` + datos de entrega y
  pago (para no volver a escribirlos). La **clave** es `id` del platillo + tamaño
  si viene de Supabase, o `nombre` + tamaño con el respaldo (que no trae ids).
- Cada línea guarda nombre y precio del momento en que se agregó. Al cargar la
  carta, si el platillo sigue ahí, se actualiza el precio al actual; si ya no
  existe, la línea se marca "Ya no está en la carta" y no se incluye al enviar.
- Ubicación: `navigator.geolocation` solo al tocar el botón (nunca sola); se
  guarda como enlace de Google Maps. Si el permiso se niega: "No pudimos obtener
  tu ubicación. Escribe bien tus referencias y listo." No es obligatoria.

## Movimiento (reglas del sitio)

Solo `transform` y `opacity`; ease-out `cubic-bezier(0.23,1,0.32,1)` y
ease-in-out `cubic-bezier(0.77,0,0.175,1)`. La ventana del pedido sube con
ease-in-out (~300 ms) en celular y entra de lado en computadora; la de tamaño
igual que las del panel. La barra entra deslizándose desde abajo la primera
vez. Hover solo con `(hover:hover) and (pointer:fine)`. Movimiento reducido:
solo fundidos. Nada pulsa ni se mueve solo.

## Accesibilidad

`<dialog>` con `showModal()`; foco al título o primer campo; Escape cierra;
el foco regresa al botón que la abrió. Botones de cantidad con nombre
("Quitar uno de Cóctel de camarón"). Región `role="status"` para "Se agregó…".
Campos con `<label>`, `autocomplete` (`name`, `street-address`), `inputmode`
numérico en "¿Con cuánto pagas?". La barra fija no tapa el último platillo
(padding inferior en la carta). axe sin errores en celular y computadora.

## Archivos

- Nuevo `js/pedido.js` (estado del pedido, guardar/cargar, armar el mensaje:
  funciones puras y probables) y `js/pedido-vista.js` (barra, ventanas).
- `js/carta.js`: botón "+" en cada renglón; avisa a pedido-vista.
- `carta.html`: barra, ventanas; quitar aviso "Para llevar" y "+$5" del pie.
- `index.html`: quitar "+$5" del pie.
- `css/pages.css` (o nuevo `css/pedido.css`): estilos.
- Prueba `pruebas/pedido.js` (Playwright): agregar con y sin tamaño, cantidades,
  notas, quitar, persistencia al recargar, faltantes, texto del mensaje
  (interceptando la URL de wa.me), domicilio vs recoger, fuera de horario,
  respaldo sin ids.

## Decisiones de Claude tras revisar el diseño

- **Un precio en categoría con tamaños** (la botella de agua en "Aguas"): se
  agrega directo, sin ventanita, porque solo hay un precio.
- **Extras de la nota de categoría** ("Combinado con pulpo +$25"): no se suman
  solos; el cliente los pide en la nota. Por eso el mensaje siempre dice que el
  negocio confirma el total, también al recoger ("Te confirmamos el total por
  WhatsApp").
- **Hora de Pachuca:** `America/Mexico_City` con `Intl.DateTimeFormat`, para que
  un teléfono con otra zona horaria no confunda el aviso de cerrado.

## Lo que queda al constructor

Nombres de clases, estructura interna del JS, iconos, y el detalle visual
dentro de las reglas de diseño y movimiento del sitio.
