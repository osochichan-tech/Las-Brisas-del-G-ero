# Las Brisas del Güero 🦐

Sitio web de **Las Brisas del Güero**, marisquería con dos sucursales (Cubitos y Plutarco). Muestra la carta completa, los platillos destacados (con fotos reales), el buffet de fin de semana, las sucursales y reseñas de clientes. Desde la carta el cliente arma su pedido y lo manda por WhatsApp o, si está en el restaurante, escanea el código QR de su mesa y se lo manda al mesero. Los dueños cambian precios y platillos desde un panel con su propia cuenta.

Proyecto de portafolio hecho con HTML, CSS y JavaScript, sin frameworks.

**Ver en línea:** <https://las-brisas-del-g-ero.pages.dev/>

> Avance por pasos:
>
> - [x] Paso 1: estructura, tokens de diseño y estilos base
> - [x] Paso 2: página de inicio
> - [x] Paso 3: carta con filtros (datos en `data/carta.json`)
> - [x] Paso 4: movimiento e interacciones
> - [x] Paso 5: revisión de accesibilidad y celular
> - [x] Publicación en Cloudflare Pages
> - [x] Etapa 3: base de datos (Supabase) y panel del dueño
> - [x] Pedidos desde la carta por WhatsApp
> - [x] Rediseño a partir de la carta impresa del restaurante
> - [x] Carta para usarse en la mesa: buscador, hoja de cada platillo y pedido con código QR
> - [x] Pantallas del restaurante: mesas, cocina, barra, códigos QR y aparatos vinculados
> - [ ] Estrenarlas en un servicio: imprimir los códigos y vincular las tabletas

## Capturas

| Inicio | Carta |
|---|---|
| ![Inicio en computadora: el pez vela del logo pintado al óleo, con el sol y las olas](docs/capturas/inicio-escritorio.webp) | ![Carta en computadora, con el buscador y los filtros](docs/capturas/carta-escritorio.webp) |

<p>
  <img src="docs/capturas/inicio-celular.webp" alt="Inicio en celular" width="240">
  &nbsp;
  <img src="docs/capturas/carta-celular.webp" alt="Carta en celular con el filtro Cócteles y aguachiles" width="240">
  &nbsp;
  <img src="docs/capturas/mesa-celular.webp" alt="Pedido desde la mesa 6: la comanda con su folio, el total y el sello Por confirmar" width="240">
</p>

![Pantalla del mesero: los pedidos por atender y las 7 mesas de Cubitos vistas desde arriba, con lo que tiene cada una encima](docs/capturas/restaurante-mesas.webp)

| Cocina | Barra |
|---|---|
| ![Comandas colgadas de un riel de acero, con los minutos que lleva cada una y la pintura de cada platillo](docs/capturas/restaurante-cocina.webp) | ![Los cócteles, las bebidas y la Torre de mariscos por preparar sobre una barra de madera y, al lado, lo que piden las mesas: una llamada y una cuenta por cobrar](docs/capturas/restaurante-barra.webp) |

## Accesibilidad

Revisado en celular (390 px y 320 px) y en computadora (1440 px):

- **0 errores** con [axe-core](https://github.com/dequelabs/axe-core) (WCAG 2.2 AA) en el inicio, la carta y el modo mesa, también con sus ventanas abiertas.
- **Contraste medido sobre la foto y la madera**, que axe no puede revisar: todo el texto pasa 4.5:1 (o 3:1 en títulos grandes), y los botones "+" de la carta pasan 3:1.
- **Navegable solo con teclado**: enlace "Saltar al contenido", anillo de foco dorado de 3 px y orden lógico.
- Botones y enlaces de al menos **44 px** de alto para tocar con el dedo.
- Filtros con `aria-pressed` y resumen con `aria-live`: el lector de pantalla anuncia el cambio.
- Respeta **"reducir movimiento"**: sin desplazamientos ni escalas, solo fundidos.
- Sin desbordes horizontales a 320 px (equivale a 400 % de zoom).

## Tecnologías

- **HTML5** semántico (`header`, `nav`, `main`, `section`, `footer`).
- **CSS** con variables (tokens de diseño), `clamp()` para tipografía fluida y diseño *mobile-first*.
- **JavaScript** puro (módulos ES) para la carta, el pedido, las animaciones y el panel de precios.
- **Supabase** (PostgreSQL) para la carta y el inicio de sesión, con reglas de acceso (RLS).
- **[Floot](https://floot.com)** (React y TypeScript) para el asistente con IA y las pantallas del restaurante.
- **Playwright** y **axe-core** para las pruebas automáticas y de accesibilidad.
- **Git y GitHub** para el control de versiones y **Cloudflare Pages** para publicarlo gratis.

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
│   ├── mural.css       Portada: la pintura por capas
│   ├── torre.css       La torre de mariscos que se arma al bajar
│   ├── carta.css       Portada de la carta, buscador, filtros y hoja del platillo
│   ├── renglones.css   Las secciones de la carta: cintas, pinturas, llaves, precios y botón "+"
│   ├── mesa.css        Pedir desde la mesa: letrero, comanda y sello
│   ├── cuenta.css      Pagar desde la mesa: la hoja "¿Cómo vas a pagar?"
│   ├── pedido.css      Barra y ventanas del pedido
│   ├── dinamica.css    Efectos: entradas, cinta de palabras, WhatsApp flotante
│   ├── servir.css      "Lo más destacado": el plato llega servido
│   ├── asistente.css   Burbuja y plática de "Pregúntale al Güero"
│   └── admin.css       Login y panel del dueño
├── js/
│   ├── main.js             Menú (se esconde y se vuelve sólido) y barra de progreso
│   ├── efectos.js          Efectos compartidos: escenas que se mueven al bajar y parallax
│   ├── mural.js            Portada: mueve cada recorte de la pintura
│   ├── secuencia.js        Torre de mariscos: secuencia de 60 imágenes en un <canvas>
│   ├── inicio.js           Efectos del inicio y "+ Agregar" en Lo más destacado
│   ├── carta-efectos.js    Efectos de la carta y la sección "Antes de pedir"
│   ├── carta.js            Dibuja la carta y maneja los filtros
│   ├── datos-carta.js      Trae la carta de Supabase (o del respaldo)
│   ├── buscar.js           Reglas del buscador: acentos, plurales y varias palabras
│   ├── opciones.js         Platillos que dan a escoger ("a la diabla o a las brisas")
│   ├── fotos.js            Qué platillos tienen foto
│   ├── pinturas.js         La pintura de cada sección y la que le toca a cada platillo
│   ├── hoja.js             Cerrar una ventana jalándola hacia abajo (celular)
│   ├── crear.js            Crea un elemento de la página en un renglón
│   ├── pesos.js            Cómo se escribe una cantidad: 1157 → "$1,157"
│   ├── ocupar.js           Un botón que está esperando: dice qué pasa y no se toca dos veces
│   ├── vigia.js            Pregunta al restaurante cada rato, y cada vez menos seguido
│   ├── pedido.js           Pedido: sumar, guardar, revisar y armar el mensaje
│   ├── pedido-vista.js     Pedido: botón "+", barra y ventanas
│   ├── mesa.js             Pedir desde la mesa: leer el QR y hablar con el restaurante
│   ├── mesa-vista.js       Pedir desde la mesa: letrero, comandas y llamar al mesero
│   ├── papel.js            Los renglones de una comanda (los usan el pedido y la cuenta)
│   ├── cuenta.js           Pagar desde la mesa: billetes, CLABE y hablar con el restaurante
│   ├── cuenta-vista.js     Pagar desde la mesa: los pasos de la hoja
│   ├── asistente.js        "Pregúntale al Güero": la plática con la IA (vía Floot)
│   ├── floot-config.js     Dirección de la app de Floot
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
│   └── generar-semilla.py  Carga inicial de los 150 platillos desde el JSON
├── pruebas/            Pruebas de las reglas de acceso, la carta y el pedido
└── assets/
    ├── fonts/          Fuentes descargadas (no dependen de Google)
    └── img/            Logo y fotos (mural/: la portada; torre/: los 60 cuadros;
                        pinturas/: una por sección de la carta;
                        servir-*.webp: platos servidos, fondo transparente)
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

1. En cada platillo hay un botón **"+"**. Si hay algo que escoger (tamaño o
   preparación) se abre la hoja del platillo.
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
- En el inicio, la torre de "Lo más destacado" también tiene "+ Agregar": usa las mismas
  funciones, así que el platillo entra igual que desde la carta. La barra
  lleva a `carta.html#pedido`, que abre "Tu pedido" directo.

## La carta: buscar, ver y escoger

Se usa con hambre y con una mano, así que casi nada se anima.

- **Buscar** (`js/buscar.js`): la gente escribe como habla. "pulpos a la diabla"
  encuentra "Pulpo a la diabla" porque antes de comparar se quitan acentos,
  plurales y palabras de relleno.
- **La hoja del platillo**: tocar un renglón abre su foto (si tiene), tamaños,
  preparación, nota y cantidad. En celular se cierra jalándola hacia abajo
  (`js/hoja.js`), con las reglas de [Vaul](https://vaul.emilkowal.ski), de Emil Kowalski.
- **Platillos que dan a escoger** (`js/opciones.js`): en la carta impresa,
  "Tostada de pulpo a la diabla o a las brisas" es un renglón; en la cocina son
  dos platillos. El nombre se separa solo y la hoja pregunta cuál. No hay que
  capturar nada aparte: basta escribirlo con comas y una "o" antes de la última
  opción. Ninguna viene marcada, porque unas pican.
- **Fotos** (`js/fotos.js`): arriba del archivo dice cómo agregar otra. Los
  platillos sin foto se ven bien igual.

## Pedir desde la mesa (código QR)

Cada mesa tiene un QR que abre la carta así:
`carta.html?sucursal=cubitos&mesa=4&codigo=7kq2m`. Con eso la página ya no pide
dirección ni abre WhatsApp: el pedido le llega al mesero.

```
Teléfono del cliente           App de Floot                Restaurante
  js/mesa.js  ──pedido──▶  /_api/mesa/pedido   ──▶  Mesas y Barra: se confirma
              ──llamada─▶  /_api/mesa/llamada  ──▶  Mesas y Barra: "Mesa 4 te llama"
              ◀─estado───  /_api/mesa/estado   ◀──  "Ya está" y "Ya la entregué"
```

- **El código es distinto en cada mesa.** Sin él, cualquiera podría escribir
  `mesa=5` desde su casa y mandar pedidos falsos. Como a un QR se le puede tomar
  foto, además el mesero confirma en la mesa antes de que lo preparen.
- **Los precios los pone el servidor.** El teléfono manda qué platillo, cuántos y
  la nota; el precio se busca en Supabase. Así nadie puede mandar un pulpo a $1.
- **Un pedido no llega dos veces.** Cada uno lleva un folio único. Si el internet
  falla justo al mandarlo y la persona lo intenta otra vez, va con el mismo folio
  y el restaurante sabe que es el mismo. Eso se llama *idempotencia*.
- **El pedido de la mesa se guarda aparte** del de a domicilio y se olvida a las
  6 horas. La mesa vive en `sessionStorage`: al cerrar la pestaña, la carta
  vuelve a ser la de siempre.
- **¿Cómo va?** Con la ventana abierta, el teléfono pregunta a los 5 segundos,
  luego a los 10, a los 20… y se detiene. Cada pregunta despierta al servidor, y
  eso cuesta.

### Pagar

"La cuenta, por favor" enseña la cuenta de toda la mesa y pregunta cómo van a pagar:
en efectivo (y con cuánto, para que ya lleven el cambio), con tarjeta en la terminal,
por transferencia o con tarjeta desde el celular. Solo salen las formas que el
restaurante tenga listas; si no se puede leer la cuenta, se pide como siempre y el
mesero va a la mesa.

- **La página nunca pide una tarjeta.** Quien paga desde su celular se va a la página de
  una empresa de cobros, como en cualquier tienda en línea seria. Ella guarda los
  números; nosotros ni los vemos. Eso se llama *pasarela de pago*.
- **El teléfono no decide que ya se pagó.** Lo dice quien recibe el dinero: la persona que
  cobra o, si fue en línea, la empresa, de servidor a servidor. Si le creyéramos al
  teléfono, cualquiera podría decir "ya pagué".
- **Cada pago es un renglón que nunca se borra**, con quién lo recibió. Si se quita, queda
  tachado con quién lo quitó: el dinero no desaparece sin que se note.
- **Todo o nada, y uno a la vez.** Si el mesero y la barra cobran la misma mesa en el mismo
  instante, la base de datos atiende a uno y luego al otro, que ya ve la cuenta pagada. Y si el
  internet falla y el cobro se manda dos veces, se guarda una: cada pago trae su propio número.

El diseño completo, con cómo se guarda y cómo se probó, está en `docs/superpowers/specs/2026-12-24-cobrar-en-la-mesa-design.md`.

### Las pantallas del restaurante

Viven en Floot, no en este repositorio:

| Pantalla | Quién la usa | Para qué |
|---|---|---|
| `/mesas` | Quien atiende, en la mano | Suena cuando llega un pedido o una llamada. Confirma, corrige, entrega y cobra |
| `/cocina` | Cocina | Las comandas confirmadas, la más vieja primero, con los minutos que llevan |
| `/barra` | Quien atiende, desde la barra | En grande, lo que se prepara ahí: los cócteles, la Torre de mariscos y las bebidas. Al lado, lo mismo que en Mesas: quien llama, lo que hay que confirmar o recoger y las cuentas |
| `/mesas/qr` | Dueños | La hoja para imprimir el código de cada mesa, cuatro por hoja |
| `/aparatos` | Dueños | Vincular las tabletas y teléfonos de cada quien, y quitarlos |
| `/admin` | Dueños | Pedidos, reservaciones, reseñas, ventas de los últimos 14 días y la caja: lo que entró hoy por cada forma de pago |

**Una comanda, dos lugares.** Si una mesa pide un cóctel y unos camarones, al
confirmar la comanda se parte sola: la barra ve el cóctel, la cocina los camarones
y las dos partes llevan el mismo folio. Cada una avanza por su cuenta: la cocina
avisa cuando lo suyo ya está, y lo de la barra lo entrega quien lo preparó. Al
cliente se le dice algo más simple: su pedido va tan avanzado como la parte más
atrasada.

**Una persona, dos pantallas.** La primera versión suponía un mesero y alguien más
en la barra: cada pantalla sonaba solo por lo suyo. Al preguntar, resultó que es la
misma persona. Con la pantalla de la barra enfrente, no se enteraba de que una mesa
la llamaba. Ahora Mesas y Barra enseñan la misma lista, "Por atender", y suenan por
lo mismo; solo cambia lo que va al lado: el plano de las mesas o lo que hay que
preparar. La lección no es de código: antes de programar cómo trabaja alguien, hay
que preguntarle. El diseño está en
`docs/superpowers/specs/2026-12-24-una-persona-mesas-y-barra-design.md`.

**Cuánto lleva, no cuánto falta.** Cada comanda dice los minutos que lleva
esperando y la más vieja va primero, pero la pantalla no la pone roja ni dice "va
tarde". Lo que tarda un platillo depende de lo que haya antes en la fila, y eso lo
sabe quien cocina. Lo que sí se guarda es a qué hora se confirmó cada comanda y a
qué hora quedó: con unas semanas de datos reales se podría calcular un tiempo.

**Cada aparato, su puesto.** La tableta de la cocina no usa la cuenta del dueño: se
vincula como WhatsApp Web. El dueño saca en `/aparatos` un código que sirve una
sola vez y vence en 10 minutos; la tableta lo escanea y a cambio recibe una llave,
que guarda en una cookie. Con ella ve nada más las pantallas de su puesto, en su
sucursal: la cocina no cobra ni ve las ventas. Si un teléfono se pierde, el dueño lo
quita y se sale en ese momento. Dos cosas que hay que entender:

- **Esconder un botón no es seguridad.** Cualquiera puede mandarle una petición al
  servidor sin usar la pantalla. Por eso las reglas de quién puede qué están en un
  solo archivo (`helpers/puestos`) y el servidor las revisa en cada petición; la
  pantalla usa las mismas, pero solo para no estorbar.
- **De los códigos y las llaves se guarda la huella, no el original.** La huella
  (SHA-256) se calcula fácil en un sentido y no se puede regresar: si alguien viera
  la base de datos, no podría entrar con lo que hay ahí.

**7 mesas o 16.** Cubitos tiene 7 mesas y Plutarco unas 16. Con más de ocho, las
del plano se achican para que quepan todas sin recorrer la pantalla. Lo decide el
CSS solo, contando cuántas hay: `.plano:has(> :nth-child(9))`.

**La insignia también ocupa lugar.** El plan gratis de Floot pone "Made with Floot"
abajo a la derecha, encima de todo, y tapaba el botón de cobrar. No se esconde: lo
que va pegado abajo se sube un poco, y solo si la insignia está. También lo decide
el CSS: `:root:has(#__Floot-madewithFloot) { --hueco-insignia: 4.5rem; }`.

**Primero en una copia.** Todo esto se construyó y se probó en una copia de la app
con su propia base de datos, y hasta el final se unió con la publicada. El cambio
de la base es una *migración*: un archivo que solo agrega tablas y columnas, y que
se puede correr dos veces sin romper nada. Mientras no haya códigos en las mesas,
los clientes no notan nada: la carta se comporta como siempre.

## Rediseño: que no parezca "hecho con IA"

Un video ("10 señales de que una web está hecha con IA") describía la
primera versión: degradados, brillos de neón, una palabra en cursiva en
cada título, etiquetas chiquitas en mayúsculas, la letra Inter, tres
tarjetas iguales... Se rediseñó copiando la **carta impresa del
restaurante**, que es su identidad real:

| En su carta impresa | En la página |
|---|---|
| Tablas de madera rojiza | Fondo `assets/img/madera.webp` (7 KB, hecha con código y que se repite sin costura) |
| Títulos en cintas azul marino con puntas cortadas | `.cinta-titulo` en `base.css`: `clip-path` con forma de paralelogramo |
| Letras blancas gruesas y angostas, en mayúsculas | [Roboto Serif](https://fonts.google.com/specimen/Roboto+Serif) fijada en su versión más negra y angosta (18 KB, en `tokens.css` se llama "Cinta") |
| "Bienvenidos" manuscrito con borde azul | Calcado de la foto de su carta y guardado como curvas (SVG) dentro de `index.html` |
| Listón rojo del logo | Botones y franja del buffet en un solo rojo, sin degradado |

- Texto en [Libre Franklin](https://fonts.google.com/specimen/Libre+Franklin): clásica de imprenta y con ceros normales (Atkinson Hyperlegible se probó, pero su cero con raya se veía raro en "12:00").
- La portada tiene un solo botón; "Pedir por WhatsApp" ya está en el menú.
- **La portada es una pintura por capas** (`mural.css` y `mural.js`): el pez vela y el sol del logo, al
  óleo, en 9 recortes. Al bajar, cada uno se mueve a su velocidad: el pez se clava, el sol se mete y la
  ola del frente tapa la pantalla. Pesa 311 KB en computadora y 120 KB en celular.
- **La torre se arma al bajar** (`torre.css` y `secuencia.js`): se explica abajo.
- **La carta copia a la impresa** (`renglones.css`): la cinta azul con su cola delgada, la llave `}` que
  junta varias preparaciones con un solo precio, los tamaños en columnas y el logo enorme, casi
  transparente, detrás de las letras.
- **Cada sección lleva su pintura** (`pinturas.js`): óleos hechos con IA, del mismo estilo que la
  portada, en `assets/img/pinturas/` (de 6 a 27 KB cada uno; se bajan hasta que están por verse). Son
  adornos, no fotos, pero no deben engañar: arriba de "Empanada de camarón" sale un camarón y no los
  ostiones que adornan Entradas, y la horchata no sale roja. Si nada le queda a un platillo, va una
  pila de platos.
- Las reseñas: una grande y dos chicas, sin cajas.
- "Lo más destacado": el plato se sirve sobre una mesa de madera (`assets/img/mesa.webp`).
- `pruebas/diseno.js` revisa las 10 señales en las dos páginas, en computadora y en celular.

## La torre que se arma (secuencia de imágenes)

Es un *flipbook*: 60 imágenes casi iguales y el scroll decide cuál se ve.

1. **De una foto a 60 cuadros.** La foto real de la torre se recortó por piezas (lechuga, aguacate,
   camarón, tres pisos, corona y pulpo). Cada pieza se puso en una escena 3D (three.js) y se le tomó
   una "foto" en 60 momentos mientras caen y la cámara gira un poco. Lo que la foto no enseña (el plato
   vacío, las tapas de los pisos) se completó con IA; por eso la página lo aclara.
2. **En la página** no hay 3D: `secuencia.js` convierte cuánto has bajado (0 a 1) en un número de cuadro
   (0 a 59) y lo dibuja en un `<canvas>`. Si un cuadro no ha llegado, usa el más cercano.
3. **El texto cae con la comida.** Cada renglón trae en el HTML su `data-llega`: el momento en que ese
   piso toca el plato. Primero "mariscos" y encima "Torre de", como la torre.
4. **Cuidar los datos.** 3 MB en computadora y 1.5 MB en celular, después de cargar lo importante y solo
   si la persona empieza a bajar. Con "reducir movimiento", ahorro de datos o internet lento se baja **una** foto.

## Inicio dinámico

Los efectos vienen de un prototipo hecho en Floot (React) y se pasaron a
HTML, CSS y JavaScript sin librerías (`css/dinamica.css` y `js/inicio.js`):

- Portada: la pintura y el título entran uno tras otro (`mural.css`).
- Números que cuentan desde 0 (4.3 y 378), cinta de palabras, barra de
  progreso arriba y menú que se vuelve sólido al bajar.
- La mesa de "Lo más destacado" se inclina con el mouse.
- (En el rediseño se quitaron las burbujas, los rayos, la luz que seguía al
  mouse, el buffet "portal", el resplandor del cierre, las corrientes de luz
  y el pulso del WhatsApp: eran adornos de plantilla.)
- "Lo más destacado" (idea de un video de referencia): unas manos traen el
  plato a la mesa. Al pasar el mouse (o tocar) otro platillo de la lista, el
  plato actual regresa por donde llegó y llega el nuevo. Los platos son
  WebP con fondo transparente; solo se anima `transform` y `opacity`, y
  JavaScript solo cambia una clase (`servir__plato--activo`). Estilos en
  `css/servir.css`.
  - La comida es la foto real del restaurante. Las manos se generaron con IA
    y la página lo avisa. Para que la IA no "redibujara" la comida, la foto
    original se volvió a pegar encima, alineada con puntos SIFT de OpenCV
    (homografía), y el fondo se quitó por color, como pantalla verde.
  - Platillos: Torre de mariscos ($260, Entradas) y Tostadas de atún
    rasurado ($215, Atún); los dos con "+ Agregar".
- En la carta: la misma pintura, con el pez ya de clavado, y "Antes de pedir":
  un "plato" que sale girando y regresa con el dibujo del aviso que elijas. Los
  platillos no se animan al bajar: hacer esperar a que aparezcan solo estorba.
- En el celular, el WhatsApp flotante se esconde junto con el menú al bajar,
  para no tapar los botones "+" de la orilla derecha.
- Solo se animan `transform`, `opacity` y `filter`, y lo que depende del
  scroll se calcula una vez por cuadro con `requestAnimationFrame`.
- Con "reducir movimiento" en el sistema, nada se mueve solo: todo aparece
  con un fundido y el buffet se ve completo.

## Asistente con IA: "Pregúntale al Güero"

Una burbuja abajo a la izquierda (WhatsApp sigue a la derecha) abre una
plática que contesta dudas de la carta, precios, horarios, envío y buffet.

```
Página (Cloudflare)  ──POST {mensajes}──▶  App de Floot /_api/asistente  ──▶  IA de Floot
   js/asistente.js   ◀──{respuesta}──────   lee la carta de Supabase          (gpt-6-luna)
```

- **¿Por qué Floot?** La IA de Floot (`@floot/ai`) ya viene lista y se paga
  con los créditos de la cuenta de Floot: no hace falta una clave de API.
  Solo corre en los servidores de Floot, por eso la página le pregunta a la
  app de Floot publicada. El código de ese lado está en Floot:
  `endpoints/asistente_POST.ts` y `helpers/asistenteWeb.tsx`.
- **Precios correctos:** Floot lee la carta de **Supabase** en cada pregunta,
  la misma que edita el dueño en su panel.
- **CORS:** el navegador solo deja que otra página llame a Floot si Floot lo
  permite. El endpoint solo acepta a `las-brisas-del-g-ero.pages.dev` (y sus
  vistas previas) y a `localhost:8765`.
- **Que nadie se acabe los créditos:** máximo 8 preguntas por minuto y 60 al
  día por persona, y 600 al día en total (se cuentan en la base de Floot,
  tabla `asistente_limites`). Si se acaban los créditos, la burbuja dice
  "El asistente está descansando" y ofrece WhatsApp.
- **Seguridad:** las respuestas se muestran con `textContent` (nunca
  `innerHTML`), así que un `<script>` se ve como texto y no se ejecuta.
- Si `js/asistente.js` no carga, la página funciona igual, solo sin burbuja.
- Si la carta se abrió con el QR de una mesa, la burbuja manda con el mesero y no a WhatsApp.
- La dirección de Floot está en `js/floot-config.js`.

## Google y vista previa al compartir

- `<link rel="canonical">`: la dirección oficial de cada página.
- Etiquetas **Open Graph**: la tarjeta con foto que sale al mandar el enlace
  por WhatsApp o Facebook (`assets/img/compartir.jpg`, 1200×630).
- **JSON-LD** (schema.org `Restaurant`) en el inicio: nombre, teléfono,
  horario, carta y pagos, para que Google entienda que es un restaurante.
- **JSON-LD** `WebSite`: el nombre que Google pone arriba de la dirección. Sin
  él usa el del dueño de `pages.dev` y sale "Cloudflare". Lo decide Google, y no
  lo cambia hasta que vuelve a leer la página. Para pedírselo, en Search Console:
  *Inspección de URLs* → *Solicitar indexación*. Puede tardar semanas.
- `sitemap.xml`: la lista de páginas públicas que se entrega en Google
  Search Console, con el día en que cambió cada una (`<lastmod>`). El panel lleva
  `noindex` y no aparece en la lista.
- La página se publica en **Cloudflare Pages** (se actualiza sola con cada
  cambio en `main`). Cloudflare quita el `.html` de las direcciones
  (`carta.html` → `/carta`), por eso las direcciones oficiales van sin él.
- `404.html`: sin esta página, Cloudflare mostraría el inicio en cualquier
  dirección que no existe. `robots.txt` le dice a Google dónde está el sitemap.

## Panel del dueño

Los dueños entran a [`admin.html`](https://las-brisas-del-g-ero.pages.dev/admin)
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
| `node pruebas/buscar-logica.mjs` | Las reglas del buscador: acentos, plurales y varias palabras (sin navegador) |
| `node pruebas/carta-buscar.js` | El buscador y los filtros, como los ve y los toca la gente |
| `node pruebas/opciones-logica.mjs` | Los platillos que dan a escoger (sin navegador) |
| `node pruebas/pinturas-logica.mjs` | Que la pintura de cada platillo sea de lo que lleva (sin navegador) |
| `node pruebas/carta-secciones.js` | Las secciones: que ninguna pintura tape letras, la llave, los precios bajo su tamaño y que nada brinque al cargar |
| `node pruebas/carta-platillo.js` | La hoja del platillo: verlo, escoger, agregar y cerrarla jalándola |
| `node pruebas/mesa-logica.mjs` | Las decisiones del modo mesa: leer el QR, folios y errores (sin navegador) |
| `node pruebas/carta-mesa.js` | Pedir desde la mesa: mandar, seguir el sello, llamar al mesero y pedir la cuenta (con un restaurante de mentira) |
| `node pruebas/cuenta-logica.mjs` | Las cuentas de la cuenta: billetes que alcanzan, CLABE en grupos y qué sigue (sin navegador) |
| `node pruebas/carta-cuenta.js` | Pagar desde la mesa: las cuatro formas, cambiar de idea, tarjeta rechazada, sin internet y en cinco tamaños (con un restaurante de mentira) |
| `node pruebas/dinamica.js` | Efectos del inicio, "+ Agregar" en favoritos y "reducir movimiento" |
| `node pruebas/asistente.js` | "Pregúntale al Güero": abrir, preguntar, XSS, errores de Floot y teclado (sin gastar créditos: la IA es falsa) |
| `node pruebas/seo.mjs` | Lo que lee Google: canónica, vista previa al compartir, datos del restaurante y sitemap (sin navegador) |
| `node pruebas/dinamica-carta.js` | Efectos de la carta, "Antes de pedir" y "reducir movimiento" |
| `node pruebas/torre.js` | La torre que se arma: cuadros en orden, texto a tiempo, teclado, cuadros que no llegan y una sola foto con ahorro de datos |
| `node pruebas/diseno.js` | Que no parezca "hecho con IA": revisa las 10 señales del video y la identidad de la carta impresa |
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
  [Roboto Serif](https://fonts.google.com/specimen/Roboto+Serif) para títulos y
  [Libre Franklin](https://fonts.google.com/specimen/Libre+Franklin) para texto.
- **Pintura de la portada** (`assets/img/mural/`): hecha para este sitio con IA (Floot) a partir del logo
  y recortada en capas con código.
- **Torre que se arma** (`assets/img/torre/`): foto del restaurante; el plato vacío y las partes que la foto
  no enseña se completaron con IA (Floot). La tabla de madera está hecha con código.
- **Fotos** de las sucursales Cubitos y Plutarco: © Las Brisas del Güero, usadas con permiso del negocio.
- Logo y contenido de la carta: © Las Brisas del Güero.
