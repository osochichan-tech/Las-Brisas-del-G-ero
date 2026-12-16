/* ==========================================================================
   panel-precios.js — Lista de platillos: precios, agregar, editar, borrar
   --------------------------------------------------------------------------
   Flujo:
     1. iniciarPanel()    → lee la carta de Supabase (solo de ahí, ver abajo)
     2. dibujarFiltros()  → un botón por grupo, como en la carta pública
     3. dibujarLista()    → cada platillo con sus campos de precio y "Guardar"
     4. guardar()         → revisa lo escrito y lo manda a la base de datos
     5. agregar / editar / borrar → abren las ventanas de panel-platillos.js
        y, si se guardó, actualizan la lista sin recargar la página

   ¿Por qué aquí no hay respaldo (carta.json), como en la carta pública?
   Porque el respaldo puede tener precios viejos. Mostrarle al dueño un
   precio viejo para que lo "corrija" sería peor que avisarle que no cargó.
   ========================================================================== */

import { cliente } from "./supabase-cliente.js";
import { armarCarta } from "./datos-carta.js";
import { validarPrecios } from "./precios.js";
import { enviarCambio } from "./panel-red.js";
import {
  abrirFormulario, pedirBorrado, agregarPlatillo, editarPlatillo, borrarPlatillo,
} from "./panel-platillos.js";

const zona = document.querySelector("[data-panel-carta]");
const listaFiltros = document.querySelector("[data-panel-filtros]");
const contenedor = document.querySelector("[data-panel-lista]");
const mensajeCarga = document.querySelector("[data-panel-mensaje]");
const encabezado = document.querySelector(".encabezado");
const anuncio = document.querySelector("[data-panel-anuncio]");
const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)");

let iniciado = false;
let grupoActivo = null;

// Igual que en carta.js: textContent nunca ejecuta código, innerHTML sí podría
function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}


/* ---------- 1. Cargar ---------- */

// admin.js la llama cada vez que se muestra el panel. Solo carga la
// primera vez: si la sesión expira y el dueño vuelve a entrar, lo que
// tenía escrito en los campos sigue ahí.
export async function iniciarPanel() {
  if (iniciado) return;
  iniciado = true;
  mensajeCarga.textContent = "Cargando la carta…";

  try {
    const [grupos, categorias, platillos] = await Promise.all([
      leer(cliente.from("grupos").select("id,nombre").order("orden")),
      leer(cliente.from("categorias").select("id,grupo_id,nombre,tamanos,nota").order("orden")),
      leer(cliente.from("platillos").select("id,categoria_id,nombre,detalle,precios")
        .order("categoria_id").order("orden")),
    ]);
    const carta = armarCarta(grupos, categorias, platillos);
    grupoActivo = carta.grupos[0].id;
    dibujarFiltros(carta.grupos);
    dibujarLista(carta.categorias);
    mensajeCarga.textContent = "";
    zona.hidden = false;
    medirEncabezado();
  } catch (error) {
    console.error(error);
    iniciado = false;   // para que "Intentar de nuevo" vuelva a cargar
    mensajeCarga.textContent = "No se pudo cargar la carta. Revisa tu internet. ";
    const reintentar = crear("button", "enlace-boton", "Intentar de nuevo");
    reintentar.type = "button";
    reintentar.addEventListener("click", iniciarPanel);
    mensajeCarga.append(reintentar);
  }
}

// supabase-js no lanza error: lo regresa en { error }. Aquí lo convertimos
// en excepción para que Promise.all se detenga si falla cualquiera.
async function leer(consulta) {
  const { data, error } = await consulta;
  if (error) throw error;
  return data;
}

// La barra de filtros se pega debajo del encabezado del sitio; para eso
// necesita saber cuánto mide (cambia entre celular y computadora).
function medirEncabezado() {
  const medir = () =>
    document.documentElement.style.setProperty("--alto-encabezado", `${encabezado.offsetHeight}px`);
  medir();
  new ResizeObserver(medir).observe(encabezado);
}


/* ---------- 2. Filtros ---------- */

function dibujarFiltros(grupos) {
  for (const grupo of grupos) {
    const boton = crear("button", "filtro", grupo.nombre);
    boton.type = "button";
    boton.dataset.grupo = grupo.id;
    boton.setAttribute("aria-pressed", String(grupo.id === grupoActivo));
    boton.addEventListener("click", () => elegirGrupo(grupo.id, boton));
    listaFiltros.append(boton);
  }
}

function elegirGrupo(idGrupo, boton) {
  grupoActivo = idGrupo;
  for (const b of listaFiltros.children) {
    b.setAttribute("aria-pressed", String(b.dataset.grupo === idGrupo));
  }
  aplicarFiltro();
  // En celular la fila se desliza de lado: que el botón elegido quede a la vista
  boton.scrollIntoView({ block: "nearest", inline: "nearest" });
  // Y si el dueño había bajado mucho, lo regresamos al inicio de la lista
  if (contenedor.getBoundingClientRect().top < 0) zona.scrollIntoView();
}

function aplicarFiltro() {
  for (const seccion of contenedor.children) {
    seccion.hidden = seccion.dataset.grupo !== grupoActivo;
  }
}


/* ---------- 3. La lista ---------- */

function dibujarLista(categorias) {
  const fragmento = document.createDocumentFragment();
  for (const categoria of categorias) fragmento.append(crearCategoria(categoria));
  contenedor.replaceChildren(fragmento);
  aplicarFiltro();
}

function crearCategoria(categoria) {
  const seccion = crear("section", "editor-categoria");
  seccion.dataset.grupo = categoria.grupo;
  seccion.setAttribute("aria-labelledby", `cat-${categoria.id}`);

  const cabeza = crear("div", "editor-categoria__cabeza");
  const textos = crear("div");
  const titulo = crear("h2", "editor-categoria__titulo", categoria.nombre);
  titulo.id = `cat-${categoria.id}`;
  titulo.tabIndex = -1;      // para llevarle el foco después de borrar (ver borrar())
  textos.append(titulo);
  if (categoria.nota) textos.append(crear("p", "editor-categoria__nota", categoria.nota));

  const agregar = crear("button", "boton boton--contorno boton--chico editor-categoria__agregar");
  agregar.type = "button";
  agregar.dataset.agregar = "";
  agregar.append(crear("span", "", "+ Agregar"), crear("span", "solo-lector", ` platillo a ${categoria.nombre}`));
  agregar.addEventListener("click", () => agregar_(categoria, lista));
  cabeza.append(textos, agregar);
  seccion.append(cabeza);

  const lista = crear("ul", "editor-categoria__lista");
  for (const platillo of categoria.platillos) {
    lista.append(crearPlatillo(platillo, categoria));
  }
  seccion.append(lista);
  return seccion;
}

function crearPlatillo(platillo, categoria) {
  const tamanos = categoria.tamanos || [];
  const fila = crear("li", "editor");
  fila.dataset.platillo = "";
  fila.dataset.id = platillo.id;

  const texto = crear("div", "editor__texto");
  const nombreVisible = crear("p", "editor__nombre");
  const detalleVisible = crear("p", "editor__detalle");
  texto.append(nombreVisible, detalleVisible);
  fila.append(texto);

  // El nombre del platillo aparece en varios lugares: el texto visible y
  // los textos ocultos de cada botón y campo ("Guardar Camarón"...).
  // Al editar el nombre, pintarNombre() los actualiza todos.
  const nombresOcultos = [];
  const oculto = (formato) => {
    const span = crear("span", "solo-lector");
    nombresOcultos.push({ span, formato });
    return span;
  };
  function pintarNombre() {
    nombreVisible.textContent = platillo.nombre;
    detalleVisible.textContent = platillo.detalle ?? "";
    detalleVisible.hidden = !platillo.detalle;
    for (const { span, formato } of nombresOcultos) span.textContent = formato(platillo.nombre);
  }

  // Un campo por tamaño (Chico, Grande...) o uno solo si no hay tamaños.
  // Un platillo de un solo precio en una categoría con tamaños (la botella
  // de agua en "Aguas") muestra los campos y deja vacíos los demás.
  const etiquetas = tamanos.length ? tamanos : ["Precio"];
  const precios = crear("div", "editor__precios");
  const idEstado = `estado-${platillo.id}`;

  etiquetas.forEach((etiqueta, i) => {
    const caja = crear("label", "editor__precio");
    const nombre = crear("span", "editor__tamano", etiqueta);
    // Lo que oye el lector de pantalla: "Chico, Empanada de camarón"
    nombre.append(oculto((n) => `, ${n}`));

    const campo = crear("span", "editor__campo");
    campo.append(crear("span", "editor__signo", "$"));
    const entrada = crear("input");
    // type="text" + inputmode="numeric": el celular abre el teclado de
    // números, pero NO cambia lo escrito. Con type="number" el navegador
    // convertiría "85.50" en 85.5 sin avisar, y no podríamos explicar el error.
    entrada.type = "text";
    entrada.inputMode = "numeric";
    entrada.autocomplete = "off";
    entrada.dataset.precio = "";
    entrada.value = platillo.precios[i] ?? "";
    entrada.setAttribute("aria-describedby", idEstado);
    campo.append(entrada);

    caja.append(nombre, campo);
    precios.append(caja);
  });
  fila.append(precios);

  const acciones = crear("div", "editor__acciones");
  const boton = crear("button", "boton boton--coral boton--chico editor__guardar");
  boton.type = "button";
  boton.dataset.guardar = "";
  const textoBoton = crear("span", "", "Guardar");
  boton.append(textoBoton, oculto((n) => ` ${n}`));
  boton.addEventListener("click", () => guardar(fila, platillo.id, boton, textoBoton));

  // Editar (nombre y descripción) y Borrar: botones de texto más discretos
  const mas = crear("div", "editor__mas");
  const editar = crear("button", "boton-texto", "Editar");
  editar.type = "button";
  editar.dataset.editar = "";
  editar.append(oculto((n) => ` ${n}`));
  editar.addEventListener("click", () => editar_(platillo, categoria, pintarNombre, fila));
  const borrar = crear("button", "boton-texto boton-texto--peligro", "Borrar");
  borrar.type = "button";
  borrar.dataset.borrar = "";
  borrar.append(oculto((n) => ` ${n}`));
  borrar.addEventListener("click", () => borrar_(platillo, fila));
  mas.append(editar, borrar);

  // role="status": el lector de pantalla lee este texto cuando cambia,
  // sin mover el foco (avisa "Guardado ✓" o el error).
  const estado = crear("p", "editor__estado");
  estado.id = idEstado;
  estado.dataset.estado = "";
  estado.setAttribute("role", "status");
  acciones.append(boton, mas, estado);
  fila.append(acciones);
  pintarNombre();

  // Al volver a escribir, el aviso anterior ya no aplica
  precios.addEventListener("input", () => {
    estado.textContent = "";
    estado.className = "editor__estado";
    fila.dataset.cambiado = "";
    for (const e of precios.querySelectorAll("input")) e.removeAttribute("aria-invalid");
  });

  return fila;
}


/* ---------- 4. Guardar ---------- */

async function guardar(fila, id, boton, textoBoton) {
  // Doble toque: si ya está guardando, el segundo toque no hace nada.
  // (Revisamos una marca nuestra y no boton.disabled, porque el segundo
  // clic puede llegar antes de que el navegador lo pinte desactivado.)
  if (fila.dataset.guardando) return;

  const entradas = [...fila.querySelectorAll("[data-precio]")];
  const estado = fila.querySelector("[data-estado]");
  const revision = validarPrecios(entradas.map((e) => e.value));

  if (!revision.ok) {
    mostrarEstado(estado, revision.mensaje, "error");
    entradas[revision.indice].setAttribute("aria-invalid", "true");
    entradas[revision.indice].focus();
    return;
  }

  fila.dataset.guardando = "si";
  boton.disabled = true;
  textoBoton.textContent = "Guardando…";
  mostrarEstado(estado, "");

  const resultado = await guardarPrecios(id, revision.precios);

  delete fila.dataset.guardando;
  boton.disabled = false;
  textoBoton.textContent = "Guardar";

  if (resultado.ok) {
    delete fila.dataset.cambiado;
    mostrarEstado(estado, "Guardado ✓", "listo");
  } else {
    // El valor escrito se queda en el campo para intentarlo otra vez
    mostrarEstado(estado, resultado.mensaje, "error");
  }
}

function mostrarEstado(estado, texto, tipo) {
  estado.textContent = texto;
  estado.className = `editor__estado${tipo ? ` editor__estado--${tipo}` : ""}`;
}

/**
 * Manda los precios nuevos de un platillo a Supabase.
 * @returns {Promise<{ok: boolean, mensaje?: string}>}
 */
export async function guardarPrecios(id, precios) {
  // enviarCambio (panel-red.js) se encarga de: sin internet, tardó
  // demasiado, sesión expirada y "RLS no dejó cambiar nada".
  return enviarCambio((signal) =>
    cliente.from("platillos").update({ precios }).eq("id", id).select("id").abortSignal(signal));
}


/* ---------- 5. Agregar, editar y borrar ----------
   Los nombres llevan "_" al final para no confundirlos con las funciones
   de la base de datos (agregarPlatillo, etc.), que vienen de otro archivo. */

function agregar_(categoria, lista) {
  abrirFormulario({
    titulo: "Agregar platillo",
    contexto: `En: ${categoria.nombre}`,
    tamanos: categoria.tamanos?.length ? categoria.tamanos : ["Precio"],
    alGuardar: async (datos) => {
      const resultado = await agregarPlatillo(categoria.id, datos);
      if (resultado.ok) {
        const fila = crearPlatillo(resultado.platillo, categoria);
        lista.append(fila);
        resaltar(fila);
        anunciar(`Se agregó «${resultado.platillo.nombre}» al final de ${categoria.nombre}.`);
      }
      return resultado;
    },
  });
}

function editar_(platillo, categoria, pintarNombre, fila) {
  abrirFormulario({
    titulo: "Editar platillo",
    contexto: `En: ${categoria.nombre}. Los precios se cambian en la lista.`,
    tamanos: null,
    inicial: { nombre: platillo.nombre, detalle: platillo.detalle ?? "" },
    alGuardar: async (datos) => {
      const resultado = await editarPlatillo(platillo.id, datos);
      if (resultado.ok) {
        platillo.nombre = resultado.platillo.nombre;
        platillo.detalle = resultado.platillo.detalle;
        pintarNombre();
        resaltar(fila);
        anunciar(`Se guardó «${platillo.nombre}».`);
      }
      return resultado;
    },
  });
}

function borrar_(platillo, fila) {
  pedirBorrado(platillo.nombre, async () => {
    const resultado = await borrarPlatillo(platillo.id);
    if (resultado.ok) {
      // El botón "Borrar" va a desaparecer con su fila; si el foco se
      // quedara ahí, el teclado y el lector de pantalla se perderían.
      // Lo llevamos al título de la categoría.
      const titulo = fila.closest(".editor-categoria").querySelector(".editor-categoria__titulo");
      quitarFila(fila);
      titulo.focus();
      anunciar(`Se borró «${platillo.nombre}».`);
    }
    return resultado;
  });
}

// Un destello dorado que se desvanece: "aquí quedó tu cambio"
function resaltar(fila) {
  fila.classList.remove("editor--resaltado");
  void fila.offsetWidth;   // reinicia la animación si ya estaba
  fila.classList.add("editor--resaltado");
  fila.scrollIntoView({ block: "nearest", behavior: movimientoReducido.matches ? "auto" : "smooth" });
}

// La fila se desvanece y luego se quita
function quitarFila(fila) {
  fila.classList.add("editor--saliendo");
  fila.addEventListener("animationend", () => fila.remove(), { once: true });
  // Por si la animación no corre (pestaña en segundo plano)
  setTimeout(() => fila.remove(), 400);
}

// Lo que se escribe aquí lo lee el lector de pantalla (role="status").
// Lo vaciamos primero para que repita el aviso aunque sea el mismo texto.
function anunciar(texto) {
  anuncio.textContent = "";
  setTimeout(() => { anuncio.textContent = texto; }, 50);
}

// Si el dueño intenta salir con precios escritos sin guardar, el navegador
// le pregunta si de verdad quiere salir.
window.addEventListener("beforeunload", (evento) => {
  if (contenedor.querySelector("[data-cambiado]")) evento.preventDefault();
});
