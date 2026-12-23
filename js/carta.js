/* ==========================================================================
   carta.js — Dibuja la carta y maneja los filtros
   --------------------------------------------------------------------------
   Flujo:
     1. iniciarCarta()      → pide los datos (Supabase o respaldo, ver datos-carta.js)
     2. dibujarFiltros()    → un botón por grupo (Todo, Entradas, ...)
     3. dibujarCategorias() → una tarjeta por categoría, con sus platillos
     4. elegirGrupo()       → al tocar un filtro, oculta lo que no corresponde

   Este archivo no sabe de dónde vienen los datos: solo los dibuja.
   Separar "conseguir datos" de "mostrarlos" permitió cambiar el JSON por la
   base de datos sin tocar nada de lo que dibuja la carta.
   ========================================================================== */

// Se carga como módulo (type="module"): ver la nota al inicio de main.js.
import { cargarCarta } from "./datos-carta.js";
import { iniciarPedido, pedirAgregar } from "./pedido-vista.js";

const DURACION_FUNDIDO = 150; // ms; igual que en .carta__categorias (pages.css)

// Elementos del HTML que vamos a usar. Los buscamos por atributos data-*
// y no por clases: las clases son para el estilo, data-* para el JavaScript.
const contenedor = document.querySelector("[data-carta]");
const listaFiltros = document.querySelector("[data-filtros]");
const indicador = document.querySelector("[data-indicador]");
const resumen = document.querySelector("[data-resumen]");
const barraFiltros = document.querySelector("[data-barra-filtros]");
const marcadorFiltros = document.querySelector("[data-marcador-filtros]");
const encabezado = document.querySelector("[data-encabezado]");

const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)");

// Intl.NumberFormat da formato de moneda mexicana: 165 → "$165"
const formatoPrecio = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 0,
});

let carta = null;          // los datos de la carta, cuando lleguen
let grupoActivo = "todo";


/* ---------- Ayudante para crear elementos ----------
   Usamos textContent (y no innerHTML) para meter texto. Así, si algún día
   un nombre de platillo trae algo como "<script>", se muestra como texto
   y nunca se ejecuta. Es una buena costumbre de seguridad. */
function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}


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
  actualizarResumen();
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

  for (const grupo of grupos) {
    const boton = crear("button", "filtro", grupo.nombre);
    boton.type = "button";
    boton.dataset.grupo = grupo.id;
    boton.setAttribute("aria-pressed", String(grupo.id === grupoActivo));
    boton.addEventListener("click", () => elegirGrupo(grupo.id));
    listaFiltros.append(boton);
  }

  moverIndicador();
  // La primera vez el indicador aparece en su lugar sin deslizarse;
  // a partir del siguiente cuadro ya puede animarse.
  requestAnimationFrame(() => indicador.classList.add("filtros__indicador--listo"));

  // Si cambia el tamaño (girar el celular, cargar fuentes), lo recolocamos
  new ResizeObserver(moverIndicador).observe(listaFiltros);
}

// El indicador es una línea de 1px de ancho. Para que mida lo mismo que el
// botón activo lo "estiramos" con scaleX en vez de cambiar su width:
// animar transform es mucho más fluido que animar width.
// En computadora los filtros ocupan dos renglones, por eso también movemos en Y.
function moverIndicador() {
  const activo = listaFiltros.querySelector('[aria-pressed="true"]');
  if (!activo) return;
  const x = activo.offsetLeft;
  const y = activo.offsetTop + activo.offsetHeight + 4; // 4px debajo del botón
  indicador.style.transform = `translate(${x}px, ${y}px) scaleX(${activo.offsetWidth})`;

  // De paso guardamos la altura de la barra: la usa el CSS para que al
  // saltar a una categoría (#filetes) el título no quede tapado.
  document.documentElement.style.setProperty(
    "--alto-filtros", `${barraFiltros.offsetHeight}px`
  );
}

function elegirGrupo(idGrupo) {
  if (idGrupo === grupoActivo) return;
  grupoActivo = idGrupo;

  for (const boton of listaFiltros.querySelectorAll(".filtro")) {
    boton.setAttribute("aria-pressed", String(boton.dataset.grupo === idGrupo));
  }
  moverIndicador();
  centrarFiltroActivo();

  // El contenido se desvanece, cambia y vuelve a aparecer (150 ms, sin escalonar)
  contenedor.classList.add("carta__categorias--cambiando");
  setTimeout(() => {
    aplicarFiltro();
    actualizarResumen();
    subirAlInicioDeLaCarta();
    contenedor.classList.remove("carta__categorias--cambiando");
  }, DURACION_FUNDIDO);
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

function aplicarFiltro() {
  for (const seccion of contenedor.querySelectorAll(".categoria")) {
    // El atributo hidden oculta el elemento (y lo saca del lector de pantalla)
    seccion.hidden = grupoActivo !== "todo" && seccion.dataset.grupo !== grupoActivo;
  }
}

// Si la persona ya bajó mucho y cambia de filtro, la regresamos al
// principio de la lista para que vea el primer platillo del grupo.
function subirAlInicioDeLaCarta() {
  const limite = barraFiltros.getBoundingClientRect().bottom;
  if (resumen.getBoundingClientRect().top < limite) {
    resumen.scrollIntoView({ behavior: movimientoReducido.matches ? "auto" : "smooth" });
  }
}

function actualizarResumen() {
  const visibles = carta.categorias.filter(
    (cat) => grupoActivo === "todo" || cat.grupo === grupoActivo
  );
  const totalPlatillos = visibles.reduce((suma, cat) => suma + cat.platillos.length, 0);
  const nombre = grupoActivo === "todo"
    ? "Toda la carta"
    : carta.grupos.find((g) => g.id === grupoActivo).nombre;
  const palabraCategoria = visibles.length === 1 ? "categoría" : "categorías";

  resumen.textContent =
    `${nombre}: ${visibles.length} ${palabraCategoria}, ${totalPlatillos} platillos`;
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

  const encabezadoCategoria = crear("header", "categoria__encabezado");
  const titulo = crear("h2", "cinta-titulo", categoria.nombre);   // cinta azul, como en su carta impresa
  titulo.id = `titulo-${categoria.id}`;
  encabezadoCategoria.append(titulo);
  if (categoria.nota) {
    encabezadoCategoria.append(crear("p", "categoria__nota", categoria.nota));
  }
  seccion.append(encabezadoCategoria);

  // Algunas categorías tienen varios tamaños (Chico / Mediano / Grande)
  const tamanos = categoria.tamanos || [];
  if (tamanos.length) {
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
  const tamanos = categoria.tamanos || [];
  const fila = crear("li", "renglon");

  const texto = crear("div", "renglon__texto");
  texto.append(crear("p", "renglon__nombre", platillo.nombre));
  if (platillo.detalle) {
    texto.append(crear("p", "renglon__detalle", platillo.detalle));
  }
  fila.append(texto);

  // Precios y "+" van juntos: si el nombre no cabe al lado, bajan juntos
  // a un segundo renglón en vez de encimarse con el nombre.
  const precios = crear("div", "renglon__precios");
  platillo.precios.forEach((precio, i) => {
    const celda = crear("span", "renglon__precio");
    // Texto oculto para lector de pantalla: "Chico $105", "Mediano $135"...
    if (tamanos[i]) celda.append(crear("span", "solo-lector", `${tamanos[i]} `));
    celda.append(formatoPrecio.format(precio));
    precios.append(celda);
  });

  // Botón "+" para agregar al pedido. El nombre accesible incluye la
  // categoría porque "Camarón" aparece en cinco categorías distintas.
  const agregar = crear("button", "renglon__agregar");
  agregar.type = "button";
  agregar.dataset.agregarPlatillo = "";
  agregar.setAttribute("aria-label", `Agregar ${platillo.nombre}, ${categoria.nombre}`);
  // Dos íconos encimados: "+" y "✓". El CSS muestra la palomita un
  // momento cuando el platillo se agrega (clase renglon__agregar--hecho).
  agregar.append(
    icono("M12 5v14M5 12h14", "renglon__icono renglon__icono--mas"),
    icono("M5 12.5l4.5 4.5L19 7.5", "renglon__icono renglon__icono--listo"),
  );
  agregar.addEventListener("click", () => pedirAgregar(platillo, categoria, agregar));
  precios.append(agregar);
  fila.append(precios);

  return fila;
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
iniciarCarta();
