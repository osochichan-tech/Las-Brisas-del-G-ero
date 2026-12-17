/* =============================================================
   pedido-vista.js — Lo que el cliente ve y toca del pedido

   pedido.js decide (sumar, guardar, armar el mensaje);
   este archivo solo dibuja y escucha clics:
     - la ventana para elegir tamaño y cantidad,
     - la barra de abajo con "3 platillos · $318",
     - el aviso para lector de pantalla ("Se agregó …").

   Cada cambio sigue el mismo camino:
     pedido = agregar(pedido, …)  →  cambiar(pedido)  →  guardar y dibujar
   ============================================================= */

import {
  claveDe, nombreDe, cargarPedido, guardarPedido, agregar, cuenta, sincronizar,
} from "./pedido.js";

const barra = document.querySelector("[data-barra-pedido]");
const barraCuenta = document.querySelector("[data-barra-cuenta]");
const anuncio = document.querySelector("[data-anuncio-pedido]");

const dialogoTamano = document.querySelector("[data-dialogo-tamano]");
const formaTamano = dialogoTamano.querySelector("form");
const tituloTamano = dialogoTamano.querySelector("[data-titulo-tamano]");
const contextoTamano = dialogoTamano.querySelector("[data-contexto-tamano]");
const opcionesTamano = dialogoTamano.querySelector("[data-opciones-tamano]");
const cantidadTamano = dialogoTamano.querySelector("[data-cantidad]");
const confirmarTamano = dialogoTamano.querySelector("[data-confirmar-tamano]");

const pesos = (n) => `$${n}`;

let pedido = cargarPedido();
let enVentana = null;   // { platillo, categoria, boton, cantidad } mientras la ventana está abierta


/* ---------- Arranque ---------- */

/** carta.js la llama cuando ya dibujó la carta. Pone al día los precios del
 *  pedido guardado (pudieron cambiar desde la última visita). */
export function iniciarPedido(carta) {
  cambiar(sincronizar(pedido, carta), { animar: false });
}

// Único lugar donde cambia el pedido: guarda y vuelve a dibujar
function cambiar(nuevo, { animar = true } = {}) {
  pedido = nuevo;
  guardarPedido(pedido);
  dibujarBarra(animar);
}


/* ---------- Agregar ---------- */

/** El "+" de cada platillo. Si solo tiene un precio se agrega directo;
 *  si tiene tamaños, abre la ventana para escoger. */
export function pedirAgregar(platillo, categoria, boton) {
  if (platillo.precios.length === 1) {
    sumar(platillo, categoria, null, platillo.precios[0], 1);
    return;
  }
  abrirTamano(platillo, categoria, boton);
}

function sumar(platillo, categoria, tamano, precio, cantidad) {
  const linea = { clave: claveDe(platillo, tamano, categoria), nombre: nombreDe(platillo, categoria), tamano, precio };
  cambiar(agregar(pedido, linea, cantidad));
  anunciar(`Se agregó ${platillo.nombre}`);
}

// role="status": el lector de pantalla lo lee sin mover el foco.
// Se borra y se vuelve a escribir para que repita aunque sea el mismo texto.
function anunciar(texto) {
  anuncio.textContent = "";
  requestAnimationFrame(() => { anuncio.textContent = texto; });
}


/* ---------- Ventana de tamaño ---------- */

function abrirTamano(platillo, categoria, boton) {
  enVentana = { platillo, categoria, boton, cantidad: 1 };
  tituloTamano.textContent = platillo.nombre;
  contextoTamano.textContent = categoria.nombre;

  // Un radio por tamaño: "Chico $105", "Mediano $135"...
  opcionesTamano.replaceChildren();
  platillo.precios.forEach((precio, i) => {
    const etiqueta = document.createElement("label");
    etiqueta.className = "opcion-tamano";
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "tamano";
    radio.value = String(i);
    radio.checked = i === 0;
    const nombre = document.createElement("span");
    nombre.textContent = categoria.tamanos?.[i] ?? `Opción ${i + 1}`;
    const costo = document.createElement("span");
    costo.className = "opcion-tamano__precio";
    costo.textContent = ` ${pesos(precio)}`;   // el espacio separa "Mediano" de "$135" al leerlo
    etiqueta.append(radio, nombre, costo);
    opcionesTamano.append(etiqueta);
  });

  actualizarTotalTamano();
  dialogoTamano.showModal();
}

function indiceElegido() {
  return Number(formaTamano.elements.tamano.value || 0);
}

function actualizarTotalTamano() {
  const { platillo, cantidad } = enVentana;
  cantidadTamano.textContent = String(cantidad);
  confirmarTamano.textContent = `Agregar · ${pesos(platillo.precios[indiceElegido()] * cantidad)}`;
}

function cambiarCantidadTamano(diferencia) {
  enVentana.cantidad = Math.min(99, Math.max(1, enVentana.cantidad + diferencia));
  actualizarTotalTamano();
}

opcionesTamano.addEventListener("change", actualizarTotalTamano);
dialogoTamano.querySelector("[data-menos]").addEventListener("click", () => cambiarCantidadTamano(-1));
dialogoTamano.querySelector("[data-mas]").addEventListener("click", () => cambiarCantidadTamano(1));
dialogoTamano.querySelector("[data-cancelar]").addEventListener("click", () => dialogoTamano.close());

formaTamano.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const { platillo, categoria, cantidad } = enVentana;
  const i = indiceElegido();
  sumar(platillo, categoria, categoria.tamanos?.[i] ?? null, platillo.precios[i], cantidad);
  dialogoTamano.close();
});

// Clic en el fondo oscuro (fuera de la tarjeta) = cancelar
dialogoTamano.addEventListener("click", (evento) => {
  if (evento.target === dialogoTamano) dialogoTamano.close();
});

// Al cerrar (Escape, Cancelar, Agregar o fondo) el foco regresa al "+"
dialogoTamano.addEventListener("close", () => {
  enVentana?.boton.focus();
  enVentana = null;
});


/* ---------- Barra de abajo ---------- */

function dibujarBarra(animar) {
  const { platillos, subtotal } = cuenta(pedido);
  const habia = !barra.hidden;
  barra.hidden = pedido.lineas.length === 0;
  document.body.classList.toggle("con-pedido", !barra.hidden);
  if (barra.hidden) return;

  barraCuenta.textContent = `${platillos} ${platillos === 1 ? "platillo" : "platillos"} · ${pesos(subtotal)}`;

  if (!animar) return;
  // La primera vez sube desde abajo; después solo el contador "rebota".
  // Quitar la clase, forzar un cálculo (offsetWidth) y ponerla de nuevo
  // reinicia la animación aunque ya se hubiera usado.
  const [elemento, clase] = habia
    ? [barraCuenta, "barra-pedido__cuenta--rebota"]
    : [barra, "barra-pedido--entra"];
  elemento.classList.remove(clase);
  void elemento.offsetWidth;
  elemento.classList.add(clase);
}
