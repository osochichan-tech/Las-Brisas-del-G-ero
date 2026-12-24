/* =============================================================
   pedido-vista.js — Lo que el cliente ve y toca del pedido

   pedido.js decide (sumar, guardar, armar el mensaje);
   este archivo solo dibuja y escucha clics:
     - la hoja del platillo (foto, tamaño, nota y cantidad),
     - la barra de abajo con "3 platillos · $318",
     - la ventana "Tu pedido" (cantidades, notas, entrega y envío),
     - el aviso para lector de pantalla ("Se agregó …").

   Cada cambio sigue el mismo camino:
     pedido = agregar(pedido, …)  →  cambiar(pedido)  →  guardar y dibujar
   ============================================================= */

import {
  claveDe, nombreDe, cargarPedido, guardarPedido, agregar, cambiarCantidad, quitar,
  ponerNota, vaciar, descontar, cuenta, sincronizar, revisarEnvio, enlaceWhatsApp, estaAbierto, soloDigitos, resumenCuenta,
} from "./pedido.js";
import { crear } from "./crear.js";
import { fotoDe } from "./fotos.js";
import { pinturaParaHoja } from "./pinturas.js";
import { opcionesDe } from "./opciones.js";
import { jalarParaCerrar } from "./hoja.js";
import { mesa, almacen, alAbrirPedido, yaPidio, enviarComanda } from "./mesa-vista.js";
import { desocupar, estaOcupado, ocupar } from "./ocupar.js";
import { pesos } from "./pesos.js";

const barra = document.querySelector("[data-barra-pedido]");
const barraCuenta = document.querySelector("[data-barra-cuenta]");
const anuncio = document.querySelector("[data-anuncio-pedido]");

const hoja = document.querySelector("[data-hoja-platillo]");
const formaHoja = hoja.querySelector("form");
const fotoHoja = hoja.querySelector("[data-foto-platillo]");
const tituloHoja = hoja.querySelector("[data-titulo-platillo]");
const contextoHoja = hoja.querySelector("[data-contexto-platillo]");
const grupoOpcion = hoja.querySelector("[data-grupo-opcion]");
const opcionesPlatillo = hoja.querySelector("[data-opciones-platillo]");
const mensajeHoja = hoja.querySelector("[data-mensaje-platillo]");
const grupoTamano = hoja.querySelector("[data-grupo-tamano]");
const opcionesTamano = hoja.querySelector("[data-opciones-tamano]");
const cantidadHoja = hoja.querySelector("[data-cantidad]");
const confirmarHoja = hoja.querySelector("[data-confirmar-platillo]");


let pedido = cargarPedido(almacen);   // en la mesa va en su propio almacén (mesa.js)
let enHoja = null;   // { platillo, categoria, cantidad, origen, mas } mientras la hoja está abierta


/* ---------- Arranque ---------- */

/** carta.js la llama cuando ya dibujó la carta. Pone al día los precios del
 *  pedido guardado (pudieron cambiar desde la última visita). */
export function iniciarPedido(carta) {
  cambiar(sincronizar(pedido, carta), { animar: false });
  // La barra del inicio trae aquí con carta.html#pedido: abrimos "Tu pedido"
  // y quitamos el #pedido para que al recargar no se vuelva a abrir sola.
  if (location.hash === "#pedido" && pedido.lineas.length) {
    history.replaceState(null, "", location.pathname + location.search);
    abrirPedido();
  }
}

// Único lugar donde cambia el pedido: guarda y vuelve a dibujar
function cambiar(nuevo, { animar = true } = {}) {
  pedido = nuevo;
  guardarPedido(pedido, almacen);
  dibujarBarra(animar);
}


/* ---------- Agregar ---------- */

/** ¿Hay que escoger algo antes de agregarlo? (tamaño o preparación) */
export const daAEscoger = (platillo, categoria) =>
  platillo.precios.length > 1 || opcionesDe(platillo, categoria) !== null;

/** El "+" de cada platillo: lo agrega directo, o abre la hoja si hay que escoger. */
export function pedirAgregar(platillo, categoria, mas) {
  if (daAEscoger(platillo, categoria)) {
    verPlatillo(platillo, categoria, { origen: mas, mas });
    return;
  }
  sumar(platillo, categoria, { precio: platillo.precios[0] });
  marcarAgregado(mas);
}

function sumar(platillo, categoria, { tamano = null, opcion = null, precio, nota = "", cantidad = 1 }) {
  const nombre = nombreDe(platillo, categoria, opcion);
  const linea = { clave: claveDe(platillo, tamano, categoria, opcion), nombre, tamano, precio, nota };
  cambiar(agregar(pedido, linea, cantidad));
  anunciar(`Se agregó ${opcion ? nombre : platillo.nombre}${tamano ? ` (${tamano})` : ""}`);
}

// El "+" se vuelve "✓" dorado un segundo: confirma sin tener que mirar la barra
const tiemposHecho = new WeakMap();
function marcarAgregado(boton) {
  boton.classList.add("renglon__agregar--hecho");
  clearTimeout(tiemposHecho.get(boton));
  tiemposHecho.set(boton, setTimeout(() => boton.classList.remove("renglon__agregar--hecho"), 1000));
}

// role="status": el lector de pantalla lo lee sin mover el foco.
// Se borra y se vuelve a escribir para que repita aunque sea el mismo texto.
function anunciar(texto) {
  anuncio.textContent = "";
  requestAnimationFrame(() => { anuncio.textContent = texto; });
}


/* ---------- La hoja del platillo ---------- */

/** Abre la hoja de un platillo.
 *  origen: el botón que la abrió (al cerrar, el foco regresa ahí)
 *  mas:    el "+" de ese platillo, que se vuelve "✓" al agregarlo
 *  opcion: la preparación que tocaron ("A la mantequilla"), si tocaron una */
export function verPlatillo(platillo, categoria, { origen, mas, opcion = null }) {
  enHoja = { platillo, categoria, origen, mas, cantidad: 1 };
  formaHoja.reset();   // sin la nota ni el tamaño del platillo anterior
  mensajeHoja.textContent = "";

  const aEscoger = opcionesDe(platillo, categoria);
  tituloHoja.textContent = aEscoger?.titulo ?? platillo.nombre;
  contextoHoja.textContent = [categoria.nombre, platillo.detalle, categoria.nota]
    .filter((texto) => texto && texto !== tituloHoja.textContent).join(". ");
  dibujarRetrato(platillo, categoria);
  dibujarOpciones(aEscoger?.opciones ?? [], opcion);
  dibujarTamanos(platillo, categoria);
  actualizarTotal();

  hoja.showModal();
  hoja.scrollTop = 0;
  // El foco va al título: si fuera a la nota, se abriría el teclado del celular
  tituloHoja.focus();
}

// Arriba de la hoja va la foto del platillo. Si todavía no tiene, una pintura:
// nunca la foto de otro. Las <img> son nuevas cada vez: si solo cambiáramos
// el src, se vería el platillo anterior mientras carga el nuevo.
function dibujarRetrato(platillo, categoria) {
  const foto = fotoDe(platillo, categoria);
  const pintura = foto ? null : pinturaParaHoja(platillo, categoria);
  fotoHoja.hidden = !foto && !pintura;
  fotoHoja.classList.toggle("hoja__foto--pintura", Boolean(pintura));
  if (foto) dibujarFoto(foto);
  if (pintura) fotoHoja.replaceChildren(pintura);
}

function dibujarFoto(foto) {
  const imagen = crear("img");
  imagen.sizes = "(min-width: 48rem) 480px, 100vw";
  imagen.srcset = foto.srcset;
  imagen.src = foto.src;
  imagen.alt = foto.alt;
  fotoHoja.style.setProperty("--lado", foto.lado);
  fotoHoja.replaceChildren(imagen, crear("figcaption", "hoja__credito", foto.nota));
}

// "A la diabla", "A las brisas"... Ninguna viene elegida: si pusiéramos la primera,
// alguien con prisa se llevaría algo picoso sin querer. Solo viene elegida la que la
// persona tocó en la carta.
function dibujarOpciones(opciones, elegida) {
  grupoOpcion.hidden = opciones.length === 0;
  opcionesPlatillo.replaceChildren(...opciones.map(({ texto }) => {
    const opcion = crearRadio("opcion", texto, texto);
    opcion.querySelector("input").checked = texto === elegida;
    return opcion;
  }));
}

// "Chico $105", "Mediano $135"... Aquí sí va elegido el primero: el precio está a la vista
function dibujarTamanos(platillo, categoria) {
  grupoTamano.hidden = platillo.precios.length === 1;
  opcionesTamano.replaceChildren(...platillo.precios.map((precio, i) => {
    const opcion = crearRadio("tamano", String(i), categoria.tamanos?.[i] ?? `Opción ${i + 1}`);
    opcion.querySelector("input").checked = i === 0;
    opcion.append(crear("span", "opcion__precio", ` ${pesos(precio)}`));   // el espacio separa "Mediano" de "$135" al leerlo
    return opcion;
  }));
}

function crearRadio(grupo, valor, texto) {
  const radio = crear("input");
  radio.type = "radio";
  radio.name = grupo;
  radio.value = valor;
  const etiqueta = crear("label", "opcion");
  etiqueta.append(radio, crear("span", "", texto));
  return etiqueta;
}

const tamanoElegido = () => Number(formaHoja.elements.tamano.value);

function actualizarTotal() {
  const { platillo, cantidad } = enHoja;
  cantidadHoja.textContent = String(cantidad);
  confirmarHoja.textContent = `Agregar · ${pesos(platillo.precios[tamanoElegido()] * cantidad)}`;
}

function cambiarCantidadHoja(diferencia) {
  enHoja.cantidad = Math.min(99, Math.max(1, enHoja.cantidad + diferencia));
  actualizarTotal();
}

opcionesTamano.addEventListener("change", actualizarTotal);
opcionesPlatillo.addEventListener("change", () => { mensajeHoja.textContent = ""; });
hoja.querySelector("[data-menos]").addEventListener("click", () => cambiarCantidadHoja(-1));
hoja.querySelector("[data-mas]").addEventListener("click", () => cambiarCantidadHoja(1));
hoja.querySelector("[data-cerrar-platillo]").addEventListener("click", () => hoja.close());

formaHoja.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const { platillo, categoria, cantidad, mas } = enHoja;
  const opcion = opcionesPlatillo.querySelector(":checked")?.value;
  if (!grupoOpcion.hidden && !opcion) {
    mensajeHoja.textContent = "Escoge cuál quieres.";
    opcionesPlatillo.querySelector("input").focus();
    return;
  }
  const i = tamanoElegido();
  sumar(platillo, categoria, {
    opcion,
    tamano: categoria.tamanos?.[i] ?? null,
    precio: platillo.precios[i],
    nota: formaHoja.elements.nota.value,
    cantidad,
  });
  marcarAgregado(mas);
  hoja.close();
});

// Clic en el fondo oscuro (fuera de la hoja) = cerrar
hoja.addEventListener("click", (evento) => {
  if (evento.target === hoja) hoja.close();
});

// Como sea que se cierre (Escape, ✕, Agregar, fondo o jalándola), el foco regresa a su lugar
hoja.addEventListener("close", () => {
  enHoja?.origen.focus();
  enHoja = null;
});

jalarParaCerrar(hoja);


/* ---------- Barra de abajo ---------- */

function dibujarBarra(animar) {
  const habia = !barra.hidden;
  const vacio = pedido.lineas.length === 0;
  barra.hidden = vacio && !mesa;      // en la mesa siempre está: ahí se ve también lo ya pedido
  document.body.classList.toggle("con-pedido", !barra.hidden);
  if (barra.hidden) return;

  // En la mesa la barra lleva dos botones y solo cabe el total
  barraCuenta.textContent = mesa ? (vacio ? "" : pesos(cuenta(pedido).subtotal)) : resumenCuenta(pedido);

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


/* =============================================================
   Ventana "Tu pedido"
   ============================================================= */

const dialogoPedido = document.querySelector("[data-dialogo-pedido]");
const formaPedido = dialogoPedido.querySelector("[data-forma-pedido]");
const listaLineas = dialogoPedido.querySelector("[data-lineas]");
const subtotalPedido = dialogoPedido.querySelector("[data-subtotal]");
const vacioPedido = dialogoPedido.querySelector("[data-pedido-vacio]");
const textoVacio = dialogoPedido.querySelector("[data-texto-vacio]");
const mensajePedido = dialogoPedido.querySelector("[data-mensaje-pedido]");
const avisoCerrado = dialogoPedido.querySelector("[data-aviso-cerrado]");
const pagaCon = dialogoPedido.querySelector("[data-paga-con]");
const enviado = dialogoPedido.querySelector("[data-pedido-enviado]");
const botonUbicacion = dialogoPedido.querySelector("[data-ubicacion]");
const textoUbicacion = dialogoPedido.querySelector("[data-texto-ubicacion]");
const estadoUbicacion = dialogoPedido.querySelector("[data-estado-ubicacion]");
const tituloPedido = dialogoPedido.querySelector("#titulo-pedido");
const botonMesero = dialogoPedido.querySelector("[data-enviar-mesero]");

// Los campos de texto se llaman igual que en pedido.entrega (name="nombre"...)
const CAMPOS_TEXTO = ["nombre", "direccion", "referencias", "pagaCon"];

barra.addEventListener("click", abrirPedido);
dialogoPedido.querySelector("[data-cerrar-pedido]").addEventListener("click", () => dialogoPedido.close());
dialogoPedido.querySelector("[data-ver-carta]").addEventListener("click", () => dialogoPedido.close());
dialogoPedido.addEventListener("click", (evento) => {
  if (evento.target === dialogoPedido) dialogoPedido.close();
});

// Al cerrarse, el navegador regresa el foco al botón que abrió la ventana
// (la barra). Pero si el pedido quedó vacío, la barra se escondió y el foco
// caería "a la nada": quien usa teclado o lector de pantalla perdería su
// lugar. Entonces lo mandamos al título de la carta.
dialogoPedido.addEventListener("close", () => {
  if (barra.hidden) document.querySelector("#titulo-carta")?.focus();
});

jalarParaCerrar(dialogoPedido);

function abrirPedido() {
  enviado.hidden = true;
  mensajePedido.textContent = "";
  avisoCerrado.hidden = estaAbierto();   // se revisa cada vez que se abre
  llenarEntrega();
  dibujarPedido();
  if (mesa) alAbrirPedido();
  dialogoPedido.showModal();
  // El foco va al título: el lector de pantalla dice "Tu pedido" y la
  // persona sigue con Tab desde arriba, sin que se abra el teclado del celular.
  tituloPedido.focus();
}


/* ---------- Platillos ---------- */

function dibujarPedido() {
  const vacio = pedido.lineas.length === 0;
  vacioPedido.hidden = !vacio;
  textoVacio.textContent = mesa && yaPidio() ? "¿Se te antoja algo más?" : "Aún no agregas platillos.";
  formaPedido.hidden = vacio;
  subtotalPedido.textContent = pesos(cuenta(pedido).subtotal);
  listaLineas.replaceChildren(...pedido.lineas.map(crearLinea));
}

function crearLinea(linea) {
  const nombre = linea.tamano ? `${linea.nombre} (${linea.tamano})` : linea.nombre;
  const li = crear("li", "linea");
  li.dataset.linea = "";
  li.dataset.clave = linea.clave;
  li.classList.toggle("linea--no-disponible", Boolean(linea.noDisponible));

  const cabeza = crear("div", "linea__cabeza");
  cabeza.append(crear("p", "linea__nombre", nombre), crear("p", "linea__precio", pesos(linea.precio * linea.cantidad)));
  li.append(cabeza);
  if (linea.noDisponible) li.append(crear("p", "linea__aviso", "Ya no está en la carta"));

  const controles = crear("div", "linea__controles");
  if (!linea.noDisponible) {
    const cantidad = crear("div", "cantidad cantidad--chica");
    const menos = botonCantidad("−", `Quitar uno de ${nombre}`, "menos", () => cambiarLinea(linea.clave, linea.cantidad - 1, "menos"));
    const numero = crear("span", "cantidad__numero", String(linea.cantidad));
    numero.dataset.cantidadLinea = "";
    const mas = botonCantidad("+", `Agregar uno de ${nombre}`, "mas", () => cambiarLinea(linea.clave, linea.cantidad + 1, "mas"));
    cantidad.append(menos, numero, mas);
    controles.append(cantidad);
  }
  const quitarBoton = crear("button", "boton-texto boton-texto--peligro", "Quitar");
  quitarBoton.type = "button";
  quitarBoton.dataset.quitar = "";
  quitarBoton.setAttribute("aria-label", `Quitar ${nombre}`);
  quitarBoton.addEventListener("click", () => quitarLinea(linea.clave));
  controles.append(quitarBoton);
  li.append(controles);

  if (!linea.noDisponible) {
    const id = `nota-${pedido.lineas.indexOf(linea)}`;
    const campo = crear("div", "linea__nota");
    const etiqueta = crear("label", "", "Nota ");
    etiqueta.htmlFor = id;
    etiqueta.append(crear("span", "dialogo__opcional", "(opcional)"));
    const nota = crear("input", "dialogo__entrada dialogo__entrada--chica");
    nota.id = id;
    nota.dataset.nota = "";
    nota.value = linea.nota;
    nota.placeholder = "Sin cebolla, con aguacate…";
    nota.maxLength = 140;
    // Al escribir no se vuelve a dibujar la lista (perdería el cursor): solo se guarda
    nota.addEventListener("input", () => {
      pedido = ponerNota(pedido, linea.clave, nota.value);
      guardarPedido(pedido, almacen);
    });
    campo.append(etiqueta, nota);
    li.append(campo);
  }
  return li;
}

function botonCantidad(simbolo, nombre, tipo, alTocar) {
  const boton = crear("button", "cantidad__boton");
  boton.type = "button";
  boton.dataset[tipo] = "";
  boton.setAttribute("aria-label", nombre);
  boton.append(crear("span", "", simbolo));
  boton.firstChild.setAttribute("aria-hidden", "true");
  boton.addEventListener("click", alTocar);
  return boton;
}

// Redibujar la lista crea botones nuevos; regresamos el foco al mismo botón
// de la misma línea para que quien usa teclado no pierda su lugar.
function cambiarLinea(clave, cantidad, tipo) {
  cambiar(cambiarCantidad(pedido, clave, cantidad));
  dibujarPedido();
  enLinea(clave, `[data-${tipo}]`)?.focus();
}

function quitarLinea(clave) {
  const indice = pedido.lineas.findIndex((l) => l.clave === clave);
  cambiar(quitar(pedido, clave));
  dibujarPedido();
  anunciar("Platillo quitado");
  // El foco pasa al "Quitar" de la línea que quedó en su lugar (o al título)
  const siguiente = pedido.lineas[Math.min(indice, pedido.lineas.length - 1)];
  const destino = siguiente ? enLinea(siguiente.clave, "[data-quitar]") : dialogoPedido.querySelector("[data-ver-carta]");
  (destino ?? tituloPedido).focus();
}

function enLinea(clave, selector) {
  const li = [...listaLineas.children].find((x) => x.dataset.clave === clave);
  return li?.querySelector(selector);
}


/* ---------- Datos de entrega ---------- */

function llenarEntrega() {
  const e = pedido.entrega;
  for (const nombre of CAMPOS_TEXTO) formaPedido.elements[nombre].value = e[nombre] ?? "";
  formaPedido.elements.modo.value = e.modo;
  formaPedido.elements.pago.value = e.pago;
  formaPedido.elements.sucursal.value = e.sucursal ?? "";
  dibujarUbicacion();
  mostrarSegunModo();
}

// Cualquier cambio en un campo (escribir, elegir un radio) pasa por aquí
formaPedido.addEventListener("input", (evento) => {
  const campo = evento.target;
  if (campo.matches("[data-nota]")) return;   // las notas se guardan en su línea
  // "¿Con cuánto pagas?" solo acepta números: si escriben "$5o0", queda "50"
  if (campo.name === "pagaCon") campo.value = soloDigitos(campo.value).slice(0, 5);
  let entrega = { ...pedido.entrega, [campo.name]: campo.value };
  if (campo.name === "modo") entrega = ajustarPago(entrega);
  // Al recoger no hay repartidor que lleve cambio: se borra para que no
  // salga en el mensaje ni se quede escondido en el campo
  if (campo.name === "modo" && entrega.modo === "recoger") {
    entrega = { ...entrega, pagaCon: "" };
    formaPedido.elements.pagaCon.value = "";
  }
  pedido = { ...pedido, entrega };
  guardarPedido(pedido, almacen);
  // Los radios de un grupo comparten nombre: el aviso pudo quedar en otro
  // radio del mismo grupo (Cubitos) aunque se eligió este (Plutarco)
  for (const mismo of formaPedido.querySelectorAll(`[name="${campo.name}"]`)) {
    mismo.removeAttribute("aria-invalid");
  }
  mensajePedido.textContent = "";
  if (campo.name === "modo" || campo.name === "pago") mostrarSegunModo();
});

// Transferencia solo existe a domicilio y tarjeta solo al recoger:
// si el cliente cambia de modo con una de esas elegida, vuelve a efectivo.
function ajustarPago(entrega) {
  const permitidos = entrega.modo === "domicilio" ? ["efectivo", "transferencia"] : ["efectivo", "tarjeta"];
  return permitidos.includes(entrega.pago) ? entrega : { ...entrega, pago: "efectivo" };
}

function mostrarSegunModo() {
  const { modo, pago } = pedido.entrega;
  formaPedido.elements.pago.value = pago;
  for (const parte of formaPedido.querySelectorAll("[data-solo]")) {
    parte.hidden = parte.dataset.solo !== modo;
  }
  pagaCon.hidden = !(modo === "domicilio" && pago === "efectivo");
}


/* ---------- Ubicación ----------
   Solo se pide cuando el cliente toca el botón, nunca sola. Si dice que
   no (o el teléfono no puede), no pasa nada: las referencias bastan. */

botonUbicacion.addEventListener("click", () => {
  if (pedido.entrega.ubicacion) {
    ponerUbicacion(null, "");
    return;
  }
  if (!navigator.geolocation) {
    ponerUbicacion(null, "No pudimos obtener tu ubicación. Escribe bien tus referencias y listo.");
    return;
  }
  estadoUbicacion.textContent = "Buscando tu ubicación…";
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const enlace = `https://maps.google.com/?q=${coords.latitude.toFixed(5)},${coords.longitude.toFixed(5)}`;
      ponerUbicacion(enlace, "Ubicación agregada ✓");
    },
    () => ponerUbicacion(null, "No pudimos obtener tu ubicación. Escribe bien tus referencias y listo."),
    { enableHighAccuracy: true, timeout: 10000 },
  );
});

function ponerUbicacion(ubicacion, estado) {
  pedido = { ...pedido, entrega: { ...pedido.entrega, ubicacion } };
  guardarPedido(pedido, almacen);
  dibujarUbicacion(estado);
}

function dibujarUbicacion(estado) {
  const tiene = Boolean(pedido.entrega.ubicacion);
  textoUbicacion.textContent = tiene ? "Quitar mi ubicación" : "Compartir mi ubicación";
  estadoUbicacion.textContent = estado ?? (tiene ? "Ubicación agregada ✓" : "");
}


/* ---------- Enviar ---------- */

const CAMPO_CON_FALTA = {
  nombre: () => formaPedido.elements.nombre,
  direccion: () => formaPedido.elements.direccion,
  sucursal: () => formaPedido.querySelector('[name="sucursal"]'),
  lineas: () => tituloPedido,
};

// Después de enviar, esperamos unos segundos antes de aceptar otro envío:
// un doble toque (muy común en el celular) abriría WhatsApp dos veces.
const ESPERA_REENVIO = 3000; // ms
let ultimoEnvio = 0;

formaPedido.addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (mesa) enviarAlMesero();
  else enviarPorWhatsApp();
});

function enviarPorWhatsApp() {
  if (Date.now() - ultimoEnvio < ESPERA_REENVIO) return;
  const revision = revisarEnvio(pedido);
  if (!revision.ok) {
    mensajePedido.textContent = revision.mensaje;
    const campo = CAMPO_CON_FALTA[revision.campo]();
    if (campo !== tituloPedido) campo.setAttribute("aria-invalid", "true");
    campo.focus();
    return;
  }
  const enlace = enlaceWhatsApp(pedido);
  // window.open puede regresar null si el navegador bloquea la pestaña nueva:
  // entonces abrimos WhatsApp en esta misma pestaña.
  ultimoEnvio = Date.now();
  if (!window.open(enlace, "_blank")) location.href = enlace;
  enviado.hidden = false;
}

// En la mesa no se abre nada: el pedido viaja solo y aquí mismo se ve qué pasó
async function enviarAlMesero() {
  if (estaOcupado(botonMesero)) return;   // ya va en camino: un doble toque no manda dos
  const lineas = pedido.lineas.filter((l) => !l.noDisponible);
  if (lineas.length === 0) {
    mensajePedido.textContent = "Ninguno de tus platillos está disponible ahora.";
    return;
  }
  const texto = botonMesero.textContent;
  mensajePedido.textContent = "";
  ocupar(botonMesero, "Enviando…");
  const respuesta = await enviarComanda(lineas);
  desocupar(botonMesero, texto);
  if (!respuesta.ok) {
    mensajePedido.textContent = respuesta.mensaje;
    return;
  }
  cambiar(descontar(pedido, lineas));
  dibujarPedido();
}

// El pedido no se borra solo al enviar: el cliente decide si ya lo mandó.
dialogoPedido.querySelector("[data-pedido-nuevo]").addEventListener("click", () => {
  cambiar(vaciar(pedido));
  dialogoPedido.close();
});
