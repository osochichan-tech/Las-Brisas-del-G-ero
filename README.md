# Las Brisas del Güero 🦐

Sitio web de **Las Brisas del Güero**, marisquería con dos sucursales (Cubitos y Plutarco). Muestra la carta completa, los platillos más pedidos, el buffet de fin de semana, las sucursales y reseñas de clientes. Desde la carta el cliente arma su pedido y lo manda por WhatsApp. Los dueños cambian precios y platillos desde un panel con su propia cuenta.

Proyecto de portafolio hecho con HTML, CSS y JavaScript, sin frameworks.

**Ver en línea:** <https://osochichan-tech.github.io/Las-Brisas-del-G-ero/>

> Avance por pasos:
>
> - [x] Paso 1: estructura, tokens de diseño y estilos base
> - [x] Paso 2: página de inicio
> - [x] Paso 3: carta con filtros (datos en `data/carta.json`)
> - [x] Paso 4: movimiento e interacciones
> - [x] Paso 5: revisión de accesibilidad y celular
> - [x] Publicación en GitHub Pages
> - [x] Etapa 3: base de datos (Supabase) y panel del dueño
> - [x] Pedidos desde la carta por WhatsApp

## Capturas

| Inicio | Carta |
|---|---|
| ![Página de inicio en computadora](docs/capturas/inicio-escritorio.webp) | ![Carta en computadora con filtros](docs/capturas/carta-escritorio.webp) |

<p>
  <img src="docs/capturas/inicio-celular.webp" alt="Inicio en celular" width="260">
  &nbsp;
  <img src="docs/capturas/carta-celular.webp" alt="Carta en celular con el filtro Cócteles y aguachiles" width="260">
</p>

## Accesibilidad

Revisado en celular (390 px y 320 px) y en computadora (1440 px):

- **0 errores** con [axe-core](https://github.com/dequelabs/axe-core) (WCAG 2.2 AA) en las dos páginas.
- **Contraste medido sobre la foto y los degradados**, que axe no puede revisar: todo el texto pasa 4.5:1 (o 3:1 en títulos grandes).
- **Navegable solo con teclado**: enlace "Saltar al contenido", anillo de foco dorado de 3 px y orden lógico.
- Botones y enlaces de al menos **44 px** de alto para tocar con el dedo.
- Filtros con `aria-pressed` y resumen con `aria-live`: el lector de pantalla anuncia el cambio.
- Respeta **"reducir movimiento"**: sin desplazamientos ni escalas, solo fundidos.
- Sin desbordes horizontales a 320 px (equivale a 400 % de zoom).

## Tecnologías

- **HTML5** semántico (`header`, `nav`, `main`, `section`, `footer`).
- **CSS** con variables (tokens de diseño), `clamp()` para tipografía fluida y diseño *mobile-first*.
- **JavaScript** puro (módulos ES) para los filtros de la carta, el pedido, las animaciones y el panel.
- **Supabase** (PostgreSQL) para la carta y el inicio de sesión, con reglas de acceso (RLS).
- **Playwright** y **axe-core** para las pruebas automáticas y de accesibilidad.
- **Git y GitHub Pages** para control de versiones y hospedaje gratuito.

## Estructura

```
├── index.html          Página de inicio
├── carta.html          Carta completa
├── admin.html          Panel del dueño (no aparece en el menú)
├── css/
│   ├── tokens.css      Colores, fuentes, tamaños y tiempos (se cambian en un solo lugar)
│   ├── base.css        Reinicio y estilos generales
│   ├── components.css  Encabezado, botones, tarjetas y ventanas (<dialog>)
│   ├── pages.css       Secciones propias de cada página
│   ├── pedido.css      Botón "+", barra y ventanas del pedido
│   ├── dinamica.css    Efectos del inicio: burbujas, portal, cinta, burbuja flotante
│   ├── asistente.css   Burbuja y panel del asistente
│   └── admin.css       Login y panel del dueño
├── js/
│   ├── main.js             Menú (se esconde y se vuelve sólido) y barra de progreso
│   ├── efectos.js          Efectos compartidos: burbujas, luz, parallax, corrientes
│   ├── inicio.js           Efectos del inicio y "+ Agregar" en Lo más pedido
│   ├── carta-efectos.js    Efectos de la carta y la sección "Antes de pedir"
│   ├── asistente.js        Burbuja del asistente con IA (plática en la página)
│   ├── carta.js            Dibuja la carta y maneja los filtros
│   ├── datos-carta.js      Trae la carta de Supabase (o del respaldo)
│   ├── pedido.js           Pedido: sumar, guardar, revisar y armar el mensaje
│   ├── pedido-vista.js     Pedido: botón "+", barra y ventanas
│   ├── supabase-config.js  URL y clave PÚBLICA de Supabase
│   ├── supabase-cliente.js Conexión con sesión (login y "Recordarme")
│   ├── admin.js            Panel: iniciar y cerrar sesión
│   ├── panel-precios.js    Panel: lista de platillos y guardar precios
│   ├── panel-platillos.js  Panel: agregar, editar y borrar (ventanas <dialog>)
│   ├── panel-red.js        Panel: manda cambios y traduce los errores
│   └── precios.js          Revisa los precios escritos (sin centavos, sin $...)
├── data/carta.json     Respaldo de la carta, por si Supabase no responde
├── supabase/
│   ├── migraciones/    SQL de las tablas y reglas de acceso (RLS)
│   ├── functions/asistente/  Edge Function que habla con Google Gemini
│   └── generar-semilla.py  Carga inicial de los 150 platillos desde el JSON
├── pruebas/            Pruebas de las reglas de acceso, la carta y el pedido
└── assets/
    ├── fonts/          Fuentes descargadas (no dependen de Google)
    └── img/            Logo y fotos
```

## Cómo correrlo

1. Clona el repositorio:
   ```bash
   git clone https://github.com/osochichan-tech/Las-Brisas-del-G-ero.git
   cd Las-Brisas-del-G-ero
   ```
2. Levanta un servidor local (la carta se carga con `fetch`, que no funciona abriendo el archivo con doble clic):
   ```bash
   python3 -m http.server 8000
   ```
   También sirve la extensión **Live Server** de VS Code.
3. Abre <http://localhost:8000> en el navegador.

## Pedidos por WhatsApp

El cliente arma su pedido en la carta y lo manda por WhatsApp al
**771 221 1301**. No hay pago en línea ni cuentas de cliente, y los pedidos
**no** se guardan en la base de datos: los dueños trabajan igual que siempre,
desde WhatsApp.

1. En cada platillo hay un botón **"+"**. Si tiene tamaños (cócteles, aguas)
   se abre una ventanita para escoger tamaño y cantidad.
2. Abajo aparece una barra con "3 platillos · $318". Al tocarla se abre
   **"Tu pedido"**: cambiar cantidades, quitar platillos y escribir notas
   ("sin cebolla").
3. El cliente elige **a domicilio** (nombre, dirección, referencias, ubicación
   opcional; efectivo o transferencia) o **paso a recoger** (sucursal Cubitos o
   Plutarco; efectivo o tarjeta).
4. "Enviar pedido por WhatsApp" abre WhatsApp con el mensaje ya escrito.

Qué le llega al negocio (arriba lo de cocina, abajo lo del repartidor, para
reenviarlo completo):

```
🦐 *PEDIDO – Las Brisas del Güero*

2 × Cócteles · Camarón (Mediano) — $270
1 × Entradas · Empanada de camarón — $48
   Nota: sin cebolla

*Subtotal: $318*
Envío: por confirmar

📍 *ENTREGA A DOMICILIO*
Nombre: Ana López
Dirección: Calle Hidalgo 12, col. Centro
Referencias: casa azul, junto a la tienda
Ubicación: https://maps.google.com/?q=20.12340,-98.73210
Pago: efectivo (paga con $500)

Quedo pendiente de que me confirmen el total. ¡Gracias!
```

- **El envío y el total se confirman por WhatsApp.** El sitio no muestra
  ningún costo de envío: sin costo en la misma colonia y, para otras zonas,
  depende de la distancia.
- Cada platillo lleva su **categoría** ("Cócteles · Camarón"): "Camarón" existe
  en cinco categorías y la cocina tiene que saber cuál es.
- El pedido se guarda **en el navegador del cliente** (`localStorage`): si
  cierra la página y vuelve, sigue ahí. Al volver se ponen al día los precios;
  si un platillo ya no está en la carta, se marca y no se envía.
- Fuera de horario (antes de 9 am o desde 7 pm, hora de Pachuca) se avisa que
  está cerrado, pero el pedido se puede enviar igual.
- La lógica (`js/pedido.js`) son funciones puras: reciben datos y regresan
  datos, sin tocar la página. Por eso se prueban con Node, sin navegador.
- En el inicio, "Lo más pedido" también tiene "+ Agregar": usa las mismas
  funciones, así que el platillo entra igual que desde la carta. La barra
  lleva a `carta.html#pedido`, que abre "Tu pedido" directo.

## Inicio dinámico

Los efectos vienen de un prototipo hecho en Floot (React) y se pasaron a
HTML, CSS y JavaScript sin librerías (`css/dinamica.css` y `js/inicio.js`):

- Portada: la foto entra enfocándose, el título sube palabra por palabra,
  rayos de luz y burbujas como bajo el agua, una luz que sigue al mouse y
  parallax (la foto baja más lento que la página).
- Números que cuentan desde 0 (4.3 y 378), cinta de palabras, barra de
  progreso arriba y menú que se vuelve sólido al bajar.
- Tarjetas que se inclinan con el mouse, buffet que se abre como un portal,
  resplandor en el cierre y botón flotante de WhatsApp que pulsa.
- Corrientes de luz: tres líneas brillantes que se dibujan al bajar hacia
  "Lo más pedido" y luego las recorren chispas. Usan `pathLength="1"` en el
  SVG para dibujarse con `stroke-dashoffset` sin medir el largo de cada línea.
- En la carta: la misma portada animada, categorías que aparecen al bajar
  (solo con desenfoque, sin moverse, para que un toque al "+" nunca falle) y
  "Antes de pedir": un "plato" que sale girando y regresa con el dibujo del
  aviso que elijas, inspirado en el video de un restaurante.
- En el celular, la burbuja flotante se esconde junto con el menú al bajar,
  para no tapar los botones "+" de la orilla derecha.
- Solo se animan `transform`, `opacity` y `filter`, y lo que depende del
  scroll se calcula una vez por cuadro con `requestAnimationFrame`.
- Con "reducir movimiento" en el sistema, nada se mueve solo: todo aparece
  con un fundido y el buffet se ve completo.

## Asistente con IA

La burbuja de abajo a la derecha abre un asistente que contesta sobre la
carta, precios, horarios, envío y sucursales. Lo responde **Google Gemini**
(nivel gratuito) a través de una Edge Function de Supabase.

```
Página (asistente.js) ──► Edge Function "asistente" ──► Gemini
                              │ guarda la clave en secreto
                              │ agrega la carta y las reglas del restaurante
                              └ limita a 8 preguntas por minuto por persona
```

- **La clave de Gemini nunca está en el código.** Se guarda en Supabase:
  *Edge Functions → Secrets → `GEMINI_API_KEY`*. Sin ella, el asistente
  contesta que escriban por WhatsApp.
- Solo acepta preguntas desde la página publicada y `localhost:8765` (CORS).
- Las respuestas se muestran con `textContent`: si llegara HTML, se ve como
  texto y no se ejecuta (evita XSS).
- Avisa que no escriban datos personales: en el nivel gratuito, Google puede
  usar lo que se escribe para mejorar sus productos.
- Sin JavaScript, la burbuja es el enlace de WhatsApp de siempre.

Al enviar un pedido, la ventana avisa: *"Cuando lo envíes en WhatsApp, en un
momento te atendemos para confirmar tu pedido y el total."* La respuesta
automática **dentro de WhatsApp** se configura en WhatsApp Business
(mensaje de bienvenida y de ausencia), no en la página.

## Panel del dueño

Los dueños entran a [`admin.html`](https://osochichan-tech.github.io/Las-Brisas-del-G-ero/admin.html)
con su correo y contraseña. Ahí pueden:

- **Cambiar precios**: eligen un grupo, escriben el precio y tocan *Guardar*.
- **Agregar** un platillo (va al final de su categoría), **editar** su nombre o
  descripción y **borrarlo** (pide confirmación).

Los clientes ven los cambios al instante en la carta. La página del panel no
aparece en el menú y tiene `noindex` para que Google no la muestre, pero eso
**no** es lo que la protege: la protegen el inicio de sesión y las reglas de abajo.

### ¿Cómo se protege la carta?

La seguridad vive en la base de datos, no en el JavaScript. Cada tabla tiene
reglas de **RLS** (*Row Level Security*, seguridad por fila) en
[`supabase/migraciones/`](supabase/migraciones):

| Quién | Leer la carta | Cambiar la carta |
|---|---|---|
| Cualquier visitante | ✓ | ✗ |
| Alguien con cuenta que no es administrador | ✓ | ✗ |
| Alguien de la tabla `administradores` | ✓ | ✓ |

Aunque alguien modificara el JavaScript del panel en su navegador, la base de
datos rechazaría sus cambios. Además, el registro de cuentas nuevas está
**desactivado**: solo se crean cuentas desde Supabase.

### ¿Por qué la clave de Supabase está en el código?

`js/supabase-config.js` tiene la clave **pública** (`sb_publishable_…`). Está
hecha para ir en el navegador: con ella solo se puede hacer lo que permiten las
reglas de RLS. La clave **secreta** (`sb_secret_…`) se salta esas reglas, por
eso nunca está en el repositorio.

### Agregar otro administrador

1. En Supabase → **Authentication → Users → Add user → Create new user**: escribe
   su correo y una contraseña temporal (que la persona cambie después).
2. Copia el **User UID** de la nueva cuenta.
3. En **SQL Editor** corre:
   ```sql
   insert into public.administradores (user_id) values ('pega-aquí-el-uid');
   ```

Para quitarle el permiso: `delete from public.administradores where user_id = '…';`

### Precios guardados

Cada platillo guarda sus precios como una lista: `{165}` si tiene uno solo, o
`{105,135,175}` si tiene un precio por tamaño, en el mismo orden que los
`tamanos` de su categoría. La base de datos acepta un precio, o uno por tamaño.

`data/carta.json` es solo un **respaldo**: la carta pública lo usa si Supabase
no responde en 5 segundos. Puede tener precios viejos; el panel nunca lo usa.

## Pruebas

Con el servidor local en el puerto **8765** (`python3 -m http.server 8765`):

| Prueba | Qué revisa |
|---|---|
| `node pruebas/rls.mjs` | Las reglas de acceso: sin permiso no se puede cambiar nada |
| `node pruebas/carta-datos.js` | La carta carga de Supabase y, si falla, del respaldo |
| `node pruebas/pedido-logica.mjs` | La lógica del pedido: sumas, guardado, mensaje y horario (sin navegador) |
| `node pruebas/pedido.js` | Pedir desde la carta: "+", tamaños, ventana, faltantes, ubicación y WhatsApp |
| `node pruebas/dinamica.js` | Efectos del inicio, "+ Agregar" en favoritos y "reducir movimiento" |
| `node pruebas/dinamica-carta.js` | Efectos de la carta, "Antes de pedir" y "reducir movimiento" |
| `node pruebas/asistente-funcion.mjs` | La Edge Function del asistente, con Gemini simulado (sin navegador) |
| `node pruebas/asistente.js` | La burbuja del asistente: abrir, preguntar, errores, XSS, celular |
| `node pruebas/admin-login.js` | Inicio y cierre de sesión, "Recordarme", cuenta sin permiso |
| `node pruebas/admin-precios.js` | Editar precios, precios inválidos, doble toque, sin internet |
| `node pruebas/admin-platillos.js` | Agregar, editar y borrar platillos |

Las pruebas del panel necesitan **dos cuentas de prueba** (una administradora y
otra sin permiso). Sus contraseñas **no** van en el repositorio: se pasan como
variables de entorno, por ejemplo desde un archivo `pruebas.env` fuera del proyecto:

```bash
set -a; . ~/pruebas.env; set +a     # PRUEBA_ADMIN_CORREO, PRUEBA_ADMIN_CLAVE,
node pruebas/admin-precios.js       # PRUEBA_SINPERMISO_CORREO, PRUEBA_SINPERMISO_CLAVE
```

Las cuentas se crean como en *Agregar otro administrador* (la segunda sin el
último paso) y conviene borrarlas al terminar. Las pruebas que cambian datos
regresan todo como estaba (precio original, 150 platillos).

## Créditos

- **Fuentes** (licencia [SIL Open Font License 1.1](https://openfontlicense.org)):
  [Fraunces](https://fonts.google.com/specimen/Fraunces) para títulos,
  [Inter](https://fonts.google.com/specimen/Inter) para texto y
  [Caveat Brush](https://fonts.google.com/specimen/Caveat+Brush) para la palabra de acento.
- **Fotos** de las sucursales Cubitos y Plutarco: © Las Brisas del Güero, usadas con permiso del negocio.
- Logo y contenido de la carta: © Las Brisas del Güero.
