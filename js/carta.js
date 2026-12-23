/* ==========================================================================
   carta.js — Dibuja la carta y maneja los filtros
   --------------------------------------------------------------------------
   Flujo:
     1. iniciarCarta()      → pide los datos (Supabase o respaldo, ver datos-carta.js)
     2. dibujarFiltros()    → un botón por grupo (Todo, Entradas, ...)
     3. dibujarCategorias() → una sección por categoría, con sus platillos
     4. mostrar()           → esconde lo que no toca, según el filtro (grupoActivo)
                              y lo que se está buscando (busqueda)

   Filtrar y buscar solo cambian esas dos variables y llaman a mostrar(): hay un
   único lugar que decide qué se ve, así nunca se contradicen.

   Este archivo no sabe de dónde vienen los datos: solo los dibuja.
   Separar "conseguir datos" de "mostrarlos" permitió cambiar el JSON por la
   base de datos sin tocar nada de lo que dibuja la carta.
   ========================================================================== */

// Se carga como módulo (type="module"): ver la nota al inicio de main.js.
import { cargarCarta } from "./datos-carta.js";
import { crear } from "./crear.js";
import { daAEscoger, iniciarPedido, pedirAgregar, verPlatillo } from "./pedido-vista.js";
import { fotoDe } from "./fotos.js";
import { opcionesEnLlave } from "./opciones.js";
import { pinturaDe } from "./pinturas.js";
import { filtrarCarta, palabrasDe, resaltar } from "./buscar.js";

const CORTE_CINTA = 8;        // px que se inclinan las puntas de la cinta del filtro
const ESPERA_RESUMEN = 250;   // ms sin escribir antes de anunciar cuántos platillos hay

// Elementos del HTML que vamos a usar. Los buscamos por atributos data-*
// y no por clases: las clases son para el estilo, data-* para el JavaScript.
const contenedor = document.querySelector("[data-carta]");
const listaFiltros = document.querySelector("[data-filtros]");
const resumen = document.querySelector("[data-resumen]");
const barraFiltros = document.querySelector("[data-barra-filtros]");
const marcadorFiltros = document.querySelector("[data-marcador-filtros]");
const encabezado = document.querySelector("[data-encabezado]");
const buscador = document.querySelector("[data-buscador]");
const abrirBuscador = document.querySelector("[data-abrir-buscador]");
const campoBuscar = document.querySelector("[data-buscar]");
const sinResultados = document.querySelector("[data-sin-resultados]");

const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)");

// Intl.NumberFormat da formato de moneda mexicana: 165 → "$165"
const formatoPrecio = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 0,
});

let carta = null;          // los datos de la carta, cuando lleguen
let grupoActivo = "todo";
let busqueda = "";
let filas = [];            // cada platillo con su renglón: { platillo, li, nombres: [{ boton, texto }] }
let cinta;                 // la copia azul de los filtros


/* ---------- 1. Cargar los datos ---------- */

async function iniciarCarta() {
  try {
    carta = await cargarCarta();
  } catch (error) {
    // Solo llega aquí si fallaron Supabase Y el respaldo
    mostrarError(error);
    return;
  }

  // data-origen dice de dónde salieron los datos ("supabase" o "respaldo").
  // No cambia nada visible; sirve para revisar y para las pruebas.
  contenedor.dataset.origen = carta.origen;

  dibujarFiltros();
  dibujarCategorias();
  resumen.textContent = textoResumen();
  contenedor.removeAttribute("aria-busy");
  iniciarPedido(carta);   // recupera el pedido guardado y muestra la barra
  irAlAncla();
}

function mostrarError(error) {
  console.error(
    "No se pudo cargar la carta. Si abriste el archivo con doble clic, " +
    "levanta un servidor local (ver README).",
    error
  );
  contenedor.removeAttribute("aria-busy");
  contenedor.replaceChildren();

  const mensaje = crear("p", "carta__mensaje", "No pudimos cargar la carta. Pídela por WhatsApp al ");
  const enlace = crear("a", "", "771 221 1301");
  enlace.href = "https://wa.me/527712211301";
  mensaje.append(enlace, ".");
  contenedor.append(mensaje);
}


/* ---------- 2. Filtros ---------- */

function dibujarFiltros() {
  const grupos = [{ id: "todo", nombre: "Todo" }, ...carta.grupos];

  // La cinta: una copia de adorno de los mismos filtros (ver carta.css). Para el
  // lector de pantalla no existe: él ya oye los botones.
  cinta = crear("div", "filtros__cinta");
  cinta.dataset.cintaFiltros = "";
  cinta.setAttribute("aria-hidden", "true");

  for (const grupo of grupos) {
    const boton = crear("button", "filtro", grupo.nombre);
    boton.type = "button";
    boton.dataset.grupo = grupo.id;
    boton.setAttribute("aria-pressed", String(grupo.id === grupoActivo));
    boton.addEventListener("click", () => elegirGrupo(grupo.id));
    listaFiltros.append(boton);
    cinta.append(crear("span", "filtro", grupo.nombre));
  }
  listaFiltros.append(cinta);

  moverCinta();
  // La primera vez la cinta aparece en su lugar sin deslizarse;
  // a partir del siguiente cuadro ya puede animarse.
  requestAnimationFrame(() => cinta.classList.add("filtros__cinta--lista"));

  // Si cambia el tamaño (girar el celular, cargar fuentes), la recolocamos
  new ResizeObserver(moverCinta).observe(listaFiltros);
}

// Recorta la copia azul para que solo se vea sobre el filtro elegido. El recorte es
// un paralelogramo: las puntas inclinadas de las cintas de la carta impresa.
function moverCinta() {
  const activo = listaFiltros.querySelector('[aria-pressed="true"]');
  if (!activo) return;
  const x1 = activo.offsetLeft;
  const y1 = activo.offsetTop;
  const x2 = x1 + activo.offsetWidth;
  const y2 = y1 + activo.offsetHeight;
  cinta.style.clipPath =
    `polygon(${x1 + CORTE_CINTA}px ${y1}px, ${x2}px ${y1}px, ${x2 - CORTE_CINTA}px ${y2}px, ${x1}px ${y2}px)`;

  // De paso guardamos la altura de la barra: la usa el CSS para que al
  // saltar a una categoría (#filetes) el título no quede tapado.
  document.documentElement.style.setProperty(
    "--alto-filtros", `${barraFiltros.offsetHeight}px`
  );
}

function marcarFiltro(idGrupo) {
  grupoActivo = idGrupo;
  for (const boton of listaFiltros.querySelectorAll("button")) {
    boton.setAttribute("aria-pressed", String(boton.dataset.grupo === idGrupo));
  }
  moverCinta();
  centrarFiltroActivo();
}

function elegirGrupo(idGrupo) {
  if (idGrupo === grupoActivo && !busqueda) return;
  if (buscador.classList.contains("buscador--abierto") || busqueda) limpiarBusqueda();
  marcarFiltro(idGrupo);
  mostrar();
  resumen.textContent = textoResumen();
  subirAlInicioDeLaCarta();
  // El cambio es inmediato; este fundido corto solo quita lo brusco
  contenedor.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 180, easing: "ease" });
}

// En celular la fila de filtros se desliza de lado: llevamos el botón activo a la vista
function centrarFiltroActivo() {
  const activo = listaFiltros.querySelector('[aria-pressed="true"]');
  const izquierda = activo.offsetLeft - (listaFiltros.clientWidth - activo.offsetWidth) / 2;
  listaFiltros.scrollTo({
    left: izquierda,
    behavior: movimientoReducido.matches ? "auto" : "smooth",
  });
}


/* ---------- Qué se ve ---------- */

function mostrar() {
  const palabras = palabrasDe(busqueda);
  const encontradas = filtrarCarta(carta, busqueda);
  const platillosQueVan = new Set(encontradas.flatMap((categoria) => categoria.platillos));
  const categoriasQueVan = new Set(encontradas.map((categoria) => categoria.id));

  // El atributo hidden oculta el elemento (y lo saca del lector de pantalla)
  for (const fila of filas) {
    fila.li.hidden = !platillosQueVan.has(fila.platillo);
    if (!fila.li.hidden) escribirNombres(fila, palabras);
  }
  for (const seccion of contenedor.querySelectorAll(".categoria")) {
    const delGrupo = grupoActivo === "todo" || seccion.dataset.grupo === grupoActivo;
    seccion.hidden = !(delGrupo && categoriasQueVan.has(seccion.id));
  }

  sinResultados.hidden = encontradas.length > 0;
  sinResultados.querySelector("[data-termino]").textContent = `«${busqueda.trim()}»`;
}

// Escribe cada nombre marcando lo encontrado con <mark> (o tal cual, si no hay búsqueda)
function escribirNombres({ nombres }, palabras) {
  for (const { boton, texto } of nombres) {
    if (!palabras.length && boton.childElementCount === 0) continue;   // ya está limpio
    boton.replaceChildren(...resaltar(texto, palabras).map(
      (parte) => (parte.marca ? crear("mark", "", parte.texto) : document.createTextNode(parte.texto))
    ));
  }
}

function textoResumen() {
  const categorias = filtrarCarta(carta, busqueda)
    .filter((cat) => grupoActivo === "todo" || cat.grupo === grupoActivo);
  const total = categorias.reduce((suma, cat) => suma + cat.platillos.length, 0);
  const platillos = `${total} ${total === 1 ? "platillo" : "platillos"}`;
  if (busqueda.trim()) return `${platillos} con «${busqueda.trim()}»`;

  const nombre = grupoActivo === "todo"
    ? "Toda la carta"
    : carta.grupos.find((g) => g.id === grupoActivo).nombre;
  return `${nombre}: ${categorias.length} ${categorias.length === 1 ? "categoría" : "categorías"}, ${platillos}`;
}

// Si la persona ya bajó mucho y cambia lo que ve, la regresamos al principio de la
// lista. Sin animar: pueden ser miles de pixeles y marearía verlos pasar.
function subirAlInicioDeLaCarta() {
  const limite = barraFiltros.getBoundingClientRect().bottom;
  if (resumen.getBoundingClientRect().top < limite) resumen.scrollIntoView();
}


/* ---------- Buscar ---------- */

let esperaResumen;

function buscar(texto) {
  busqueda = texto;
  if (grupoActivo !== "todo") marcarFiltro("todo");   // se busca en toda la carta
  mostrar();
  subirAlInicioDeLaCarta();
  // El lector de pantalla lee el resumen cada que cambia: esperamos a que la
  // persona deje de escribir para no interrumpirla letra por letra
  clearTimeout(esperaResumen);
  esperaResumen = setTimeout(() => { resumen.textContent = textoResumen(); }, ESPERA_RESUMEN);
}

// Borra lo escrito y guarda el campo (en computadora el campo siempre se ve)
function limpiarBusqueda() {
  clearTimeout(esperaResumen);
  busqueda = "";
  campoBuscar.value = "";
  buscador.classList.remove("buscador--abierto");
  abrirBuscador.setAttribute("aria-expanded", "false");
}

function cerrarBusqueda() {
  limpiarBusqueda();
  mostrar();
  resumen.textContent = textoResumen();
  // El foco regresa a donde empezó: el botón en celular, el campo en computadora
  (abrirBuscador.checkVisibility() ? abrirBuscador : campoBuscar).focus();
}

function prepararBuscador() {
  abrirBuscador.addEventListener("click", () => {
    buscador.classList.add("buscador--abierto");
    abrirBuscador.setAttribute("aria-expanded", "true");
    campoBuscar.focus({ preventScroll: true });
    // El teclado del celular tapa media pantalla: subimos la barra hasta arriba
    // para que quepan los resultados (el menú se esconde solo al bajar, ver main.js)
    marcadorFiltros.scrollIntoView({ behavior: movimientoReducido.matches ? "auto" : "smooth" });
  });
  campoBuscar.addEventListener("input", () => buscar(campoBuscar.value));
  campoBuscar.addEventListener("keydown", (evento) => {
    if (evento.key !== "Escape") return;
    evento.preventDefault();
    cerrarBusqueda();
  });
  buscador.querySelector("[data-cerrar-buscador]").addEventListener("click", cerrarBusqueda);
  sinResultados.querySelector("[data-ver-toda]").addEventListener("click", cerrarBusqueda);
  // Es un <form>: sin esto, Enter recargaría la página. En celular además guarda el teclado.
  buscador.addEventListener("submit", (evento) => {
    evento.preventDefault();
    campoBuscar.blur();
  });
}


/* ---------- 3. Categorías y platillos ---------- */

function dibujarCategorias() {
  // DocumentFragment: armamos todo "fuera de la página" y lo insertamos
  // de una sola vez. Es más rápido que agregar 150 elementos uno por uno.
  const fragmento = document.createDocumentFragment();

  for (const categoria of carta.categorias) {
    fragmento.append(crearCategoria(categoria));
  }

  contenedor.replaceChildren(fragmento);
}

function crearCategoria(categoria) {
  const seccion = crear("section", "categoria");
  seccion.id = categoria.id;               // permite enlaces como carta.html#filetes
  seccion.dataset.grupo = categoria.grupo;
  seccion.setAttribute("aria-labelledby", `titulo-${categoria.id}`);

  const titulo = crear("h2", "cinta-titulo", categoria.nombre);   // cinta azul, como en su carta impresa
  titulo.id = `titulo-${categoria.id}`;
  const cinta = crear("div", "categoria__cinta");
  cinta.append(titulo);

  const encabezadoCategoria = crear("header", "categoria__encabezado");
  encabezadoCategoria.append(cinta);
  const pintura = pinturaDe(categoria.id, "categoria__pintura");
  if (pintura) encabezadoCategoria.append(pintura);
  if (categoria.nota) {
    encabezadoCategoria.append(crear("p", "categoria__nota", categoria.nota));
  }
  seccion.append(encabezadoCategoria);

  // Algunas categorías tienen varios tamaños (Chico / Mediano / Grande)
  const tamanos = categoria.tamanos || [];
  if (tamanos.length) {
    seccion.classList.add("categoria--tamanos");
    const fila = crear("div", "categoria__tamanos");
    fila.setAttribute("aria-hidden", "true"); // cada precio ya dice su tamaño (ver abajo)
    for (const tamano of tamanos) fila.append(crear("span", "", tamano));
    seccion.append(fila);
  }

  const lista = crear("ul", "categoria__platillos");
  for (const platillo of categoria.platillos) {
    lista.append(crearPlatillo(platillo, categoria));
  }
  seccion.append(lista);

  return seccion;
}

function crearPlatillo(platillo, categoria) {
  const fila = crear("li", "renglon");
  const agregar = crearAgregar(platillo, categoria);

  // Casi todos los platillos son un nombre. Los que juntan varias preparaciones con
  // un precio llevan una por renglón, unidas con una llave: tocar "A la mantequilla"
  // abre la hoja con esa ya escogida.
  const enLlave = opcionesEnLlave(platillo, categoria);
  const texto = crear("div", "renglon__texto");
  const nombres = (enLlave.length ? enLlave : [platillo.nombre]).map((loQueDice) => {
    const boton = crear("button", "renglon__abrir", loQueDice);
    boton.type = "button";
    boton.setAttribute("aria-haspopup", "dialog");
    boton.addEventListener("click", () => verPlatillo(platillo, categoria, {
      origen: boton,
      mas: agregar,
      opcion: enLlave.length ? loQueDice : null,
    }));
    const renglonNombre = crear("p", "renglon__nombre");
    renglonNombre.append(boton);
    texto.append(renglonNombre);
    return { boton, texto: loQueDice };
  });
  if (platillo.detalle) texto.append(crear("p", "renglon__detalle", platillo.detalle));
  fila.append(texto);

  if (enLlave.length) {
    fila.classList.add("renglon--llave");
    fila.append(crearLlave());
  }
  const foto = fotoDe(platillo, categoria);
  if (foto) {
    fila.classList.add("renglon--foto");
    fila.append(crearFoto(foto));
  }
  fila.append(crearPrecios(platillo, categoria, agregar));

  filas.push({ platillo, li: fila, nombres });
  return fila;
}

// Los precios y el "+" van juntos, a la derecha
function crearPrecios(platillo, categoria, agregar) {
  const tamanos = categoria.tamanos || [];
  const precios = crear("div", "renglon__precios");
  platillo.precios.forEach((precio, i) => {
    const celda = crear("span", "renglon__precio");
    // Texto oculto para lector de pantalla: "Chico $105", "Mediano $135"...
    if (tamanos[i] && platillo.precios.length > 1) celda.append(crear("span", "solo-lector", `${tamanos[i]} `));
    celda.append(formatoPrecio.format(precio));
    precios.append(celda);
  });
  // Un solo precio donde los demás tienen varios (la botella de agua) va en la primera
  // columna, como en la impresa: lo que falta se rellena con espacio
  if (tamanos.length > platillo.precios.length) {
    precios.style.setProperty("--faltan", tamanos.length - platillo.precios.length);
  }
  precios.append(agregar);
  return precios;
}

// Botón "+" para agregar al pedido. El nombre accesible incluye la
// categoría porque "Camarón" aparece en cinco categorías distintas.
function crearAgregar(platillo, categoria) {
  const agregar = crear("button", "renglon__agregar");
  agregar.type = "button";
  agregar.dataset.agregarPlatillo = "";
  agregar.setAttribute("aria-label", `Agregar ${platillo.nombre}, ${categoria.nombre}`);
  if (daAEscoger(platillo, categoria)) agregar.setAttribute("aria-haspopup", "dialog");
  // Dos íconos encimados: "+" y "✓". El CSS muestra la palomita un
  // momento cuando el platillo se agrega (clase renglon__agregar--hecho).
  agregar.append(
    icono("M12 5v14M5 12h14", "renglon__icono renglon__icono--mas"),
    icono("M5 12.5l4.5 4.5L19 7.5", "renglon__icono renglon__icono--listo"),
  );
  agregar.addEventListener("click", () => pedirAgregar(platillo, categoria, agregar));
  return agregar;
}

function crearFoto(foto) {
  const marco = crear("div", `renglon__foto renglon__foto--${foto.enLaCarta}`);
  const imagen = crear("img");
  imagen.loading = "lazy";
  imagen.alt = "";                         // adorno: el nombre está al lado y la hoja trae la descripción
  imagen.sizes = "240px";
  imagen.srcset = foto.srcset;
  imagen.src = foto.src;
  marco.append(imagen);
  return marco;
}

// La llave } se estira al alto del renglón (preserveAspectRatio="none") y
// "non-scaling-stroke" hace que la línea siga igual de gruesa aunque se estire
function crearLlave() {
  const llave = icono("M1 1C8 1 6 9 6 18V38C6 45 8 50 13 50C8 50 6 55 6 62V82C6 91 8 99 1 99", "renglon__llave");
  llave.setAttribute("viewBox", "0 0 14 100");
  llave.setAttribute("preserveAspectRatio", "none");
  llave.firstChild.setAttribute("vector-effect", "non-scaling-stroke");
  return llave;
}


// Ícono SVG de trazo (se dibuja con una línea, así se ve nítido a cualquier
// tamaño y toma el color del botón con currentColor)
function icono(trazo, clase) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", clase);
  const ruta = document.createElementNS("http://www.w3.org/2000/svg", "path");
  ruta.setAttribute("d", trazo);
  svg.append(ruta);
  return svg;
}


/* ---------- 4. Barra de filtros pegada ----------
   La barra queda pegada debajo del menú. En celular, cuando el menú se
   esconde, la barra debe subir con él, pero SOLO si ya está pegada arriba;
   si todavía está en su lugar normal, no debe moverse. */
function revisarSiEstaPegada() {
  const altoMenu = encabezado ? encabezado.offsetHeight : 0;
  const pegada = marcadorFiltros.getBoundingClientRect().top <= altoMenu + 1;
  barraFiltros.classList.toggle("filtros--pegada", pegada);
}


/* ---------- Anclas: carta.html#filetes ----------
   Como la carta se dibuja después de cargar la página, el navegador
   no encuentra #filetes a tiempo. Lo buscamos nosotros al terminar. */
function irAlAncla() {
  if (!location.hash) return;
  const destino = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (destino) destino.scrollIntoView();
}


window.addEventListener("scroll", revisarSiEstaPegada, { passive: true });
revisarSiEstaPegada();
prepararBuscador();
iniciarCarta();
