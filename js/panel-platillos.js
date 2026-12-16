/* ==========================================================================
   panel-platillos.js — Agregar, editar y borrar platillos
   --------------------------------------------------------------------------
   Dos partes:
     · Base de datos: agregarPlatillo(), editarPlatillo(), borrarPlatillo()
     · Ventanas (<dialog>): abrirFormulario() y pedirBorrado()

   ¿Por qué <dialog> y no un <div> que aparece?
   <dialog> con showModal() ya trae de fábrica lo difícil de accesibilidad:
   encierra el foco de Tab dentro de la ventana, se cierra con Escape,
   oscurece el fondo (::backdrop) y al cerrar regresa el foco al botón
   que la abrió. Con un <div> habría que programar todo eso a mano.
   ========================================================================== */

import { cliente } from "./supabase-cliente.js";
import { enviarCambio, SIN_INTERNET } from "./panel-red.js";
import { validarPrecios } from "./precios.js";


/* ==========================================================================
   BASE DE DATOS
   Todas regresan Promise<{ ok: true, ... } | { ok: false, mensaje }>
   ========================================================================== */

const COLUMNAS = "id,nombre,detalle,precios";

export async function agregarPlatillo(categoriaId, { nombre, detalle, precios }) {
  if (!navigator.onLine) return { ok: false, mensaje: SIN_INTERNET };

  // El platillo nuevo va al final de su categoría: orden = el mayor + 1
  const { data: ultimo, error } = await cliente
    .from("platillos")
    .select("orden")
    .eq("categoria_id", categoriaId)
    .order("orden", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { ok: false, mensaje: SIN_INTERNET };

  const resultado = await enviarCambio((signal) =>
    cliente
      .from("platillos")
      .insert({ categoria_id: categoriaId, nombre, detalle, precios, orden: (ultimo?.orden ?? 0) + 1 })
      .select(COLUMNAS)
      .abortSignal(signal));
  return resultado.ok ? { ok: true, platillo: resultado.filas[0] } : resultado;
}

export async function editarPlatillo(id, { nombre, detalle }) {
  const resultado = await enviarCambio((signal) =>
    cliente.from("platillos").update({ nombre, detalle }).eq("id", id).select(COLUMNAS).abortSignal(signal));
  return resultado.ok ? { ok: true, platillo: resultado.filas[0] } : resultado;
}

export async function borrarPlatillo(id) {
  return enviarCambio((signal) =>
    cliente.from("platillos").delete().eq("id", id).select("id").abortSignal(signal));
}

// Nombre obligatorio; descripción opcional (vacía se guarda como null)
export function validarDatos({ nombre, detalle }) {
  const limpio = nombre.trim();
  if (!limpio) return { ok: false, mensaje: "Escribe el nombre del platillo." };
  return { ok: true, datos: { nombre: limpio, detalle: detalle.trim() || null } };
}


/* ==========================================================================
   VENTANA: AGREGAR / EDITAR
   ========================================================================== */

const dialogo = document.querySelector("[data-dialogo-platillo]");
const forma = dialogo.querySelector("form");
const tituloDialogo = dialogo.querySelector("[data-titulo-dialogo]");
const contextoDialogo = dialogo.querySelector("[data-contexto-dialogo]");
const campoNombre = dialogo.querySelector("#platillo-nombre");
const campoDetalle = dialogo.querySelector("#platillo-detalle");
const zonaPrecios = dialogo.querySelector("[data-precios-dialogo]");
const listaPrecios = dialogo.querySelector("[data-lista-precios]");
const ayudaPrecios = dialogo.querySelector("[data-ayuda-precios]");
const mensajeDialogo = dialogo.querySelector("[data-mensaje-dialogo]");
const botonGuardar = dialogo.querySelector("[data-guardar-platillo]");

let alGuardarActual = null;   // qué hacer con los datos al tocar "Guardar"
let ocupado = false;          // true mientras espera a la base de datos

/**
 * @param {object} opciones
 * @param {string} opciones.titulo      "Agregar platillo" o "Editar platillo"
 * @param {string} opciones.contexto    "En: Cócteles"
 * @param {string[]|null} opciones.tamanos  campos de precio a pedir; null = no pedir precios
 * @param {{nombre?: string, detalle?: string}} [opciones.inicial]
 * @param {(datos) => Promise<{ok: boolean, mensaje?: string}>} opciones.alGuardar
 */
export function abrirFormulario({ titulo, contexto, tamanos, inicial = {}, alGuardar }) {
  tituloDialogo.textContent = titulo;
  contextoDialogo.textContent = contexto;
  campoNombre.value = inicial.nombre ?? "";
  campoDetalle.value = inicial.detalle ?? "";
  mostrarMensaje("");
  campoNombre.removeAttribute("aria-invalid");

  // Precios: uno por tamaño al agregar. Al editar no se piden:
  // esos ya se cambian directo en la lista.
  zonaPrecios.hidden = !tamanos;
  listaPrecios.replaceChildren();
  if (tamanos) {
    for (const tamano of tamanos) {
      const caja = document.createElement("label");
      caja.className = "editor__precio";
      const nombre = document.createElement("span");
      nombre.className = "editor__tamano";
      nombre.textContent = tamano;
      const campo = document.createElement("span");
      campo.className = "editor__campo";
      const signo = document.createElement("span");
      signo.className = "editor__signo";
      signo.textContent = "$";
      const entrada = document.createElement("input");
      entrada.type = "text";                 // ver la nota en panel-precios.js
      entrada.inputMode = "numeric";
      entrada.autocomplete = "off";
      entrada.dataset.precioNuevo = "";
      campo.append(signo, entrada);
      caja.append(nombre, campo);
      listaPrecios.append(caja);
    }
    ayudaPrecios.hidden = tamanos.length < 2;
  }

  alGuardarActual = alGuardar;
  dialogo.showModal();   // abre como ventana modal; el foco va al campo con autofocus
}

forma.addEventListener("submit", async (evento) => {
  evento.preventDefault();       // que el formulario no cierre la ventana solo
  if (ocupado) return;           // doble toque en "Guardar"

  const revision = validarDatos({ nombre: campoNombre.value, detalle: campoDetalle.value });
  if (!revision.ok) {
    mostrarMensaje(revision.mensaje);
    campoNombre.setAttribute("aria-invalid", "true");
    campoNombre.focus();
    return;
  }
  campoNombre.removeAttribute("aria-invalid");

  const datos = revision.datos;
  if (!zonaPrecios.hidden) {
    const entradas = [...listaPrecios.querySelectorAll("input")];
    const precios = validarPrecios(entradas.map((e) => e.value));
    if (!precios.ok) {
      mostrarMensaje(precios.mensaje);
      entradas[precios.indice].focus();
      return;
    }
    datos.precios = precios.precios;
  }

  ponerOcupado(true);
  const resultado = await alGuardarActual(datos);
  ponerOcupado(false);

  if (resultado.ok) dialogo.close();
  else mostrarMensaje(resultado.mensaje);   // lo escrito se queda para reintentar
});

dialogo.querySelector("[data-cancelar]").addEventListener("click", () => dialogo.close());

function ponerOcupado(valor) {
  ocupado = valor;
  botonGuardar.disabled = valor;
  botonGuardar.textContent = valor ? "Guardando…" : "Guardar";
}

function mostrarMensaje(texto) {
  mensajeDialogo.textContent = texto;
}


/* ==========================================================================
   VENTANA: CONFIRMAR BORRADO
   ========================================================================== */

const dialogoBorrar = document.querySelector("[data-dialogo-borrar]");
const nombreBorrar = dialogoBorrar.querySelector("[data-nombre-borrar]");
const mensajeBorrar = dialogoBorrar.querySelector("[data-mensaje-borrar]");
const botonConfirmar = dialogoBorrar.querySelector("[data-confirmar-borrado]");
let alConfirmarActual = null;
let borrando = false;

/**
 * Pregunta "¿Borrar «nombre»?". El foco empieza en "Cancelar" (autofocus
 * en el HTML): si el dueño toca Enter sin leer, no borra nada.
 * @param {string} nombre
 * @param {() => Promise<{ok: boolean, mensaje?: string}>} alConfirmar
 */
export function pedirBorrado(nombre, alConfirmar) {
  nombreBorrar.textContent = nombre;
  mensajeBorrar.textContent = "";
  alConfirmarActual = alConfirmar;
  dialogoBorrar.showModal();
}

botonConfirmar.addEventListener("click", async () => {
  if (borrando) return;
  borrando = true;
  botonConfirmar.disabled = true;
  botonConfirmar.textContent = "Borrando…";
  const resultado = await alConfirmarActual();
  borrando = false;
  botonConfirmar.disabled = false;
  botonConfirmar.textContent = "Sí, borrar";
  if (resultado.ok) dialogoBorrar.close();
  else mensajeBorrar.textContent = resultado.mensaje;
});

dialogoBorrar.querySelector("[data-cancelar]").addEventListener("click", () => dialogoBorrar.close());


/* ---------- Detalles de las dos ventanas ---------- */

for (const ventana of [dialogo, dialogoBorrar]) {
  // Escape cierra la ventana (evento "cancel"), salvo si está guardando:
  // cerrarla a medias dejaría al dueño sin saber si se guardó.
  ventana.addEventListener("cancel", (evento) => {
    if (ocupado || borrando) evento.preventDefault();
  });

  // Tocar el fondo oscuro (fuera de la tarjeta) también cierra.
  // El clic "en el <dialog> mismo" solo pasa en el fondo: la tarjeta
  // de adentro ocupa todo el contenido.
  ventana.addEventListener("click", (evento) => {
    if (evento.target === ventana && !ocupado && !borrando) ventana.close();
  });
}
