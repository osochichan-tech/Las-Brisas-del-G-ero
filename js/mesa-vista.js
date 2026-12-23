/* =============================================================
   mesa-vista.js — Lo que se ve al pedir desde la mesa

   Solo entra en acción si llegaste con el QR de una mesa. Pone el letrero
   "Mesa 4", la barra de abajo, la hoja para llamar al mesero y las comandas:
   un papelito por cada pedido que ya se mandó, con su sello de cómo va.

   mesa.js decide y habla con el restaurante; aquí se dibuja y se escuchan
   los toques. El pedido en sí (platillos, cantidades, notas) sigue siendo
   cosa de pedido-vista.js, que usa lo que se exporta aquí.
   ============================================================= */

import { SUCURSALES, almacenDeMesa, mandarLlamada, mandarPedido, mesaActual, pedirEstados, salirDeLaMesa } from "./mesa.js";
import { crear } from "./crear.js";
import { jalarParaCerrar } from "./hoja.js";

/** { sucursal, numero, codigo }, o null si la carta se abrió sin QR. */
export const mesa = mesaActual(location.search);

/** Dónde se guarda el pedido: en la mesa, aparte; desde casa, donde siempre (undefined). */
export const almacen = mesa ? almacenDeMesa(mesa) : undefined;

const buscar = (dato) => document.querySelector(`[data-${dato}]`);
const pesos = (n) => `$${n}`;


/* ---------- Preparar la página ---------- */

// La clase ya la puso el <script> de carta.html para no parpadear. Aquí se
// confirma: con un QR mal hecho se quita y la carta queda como siempre.
document.documentElement.classList.toggle("en-mesa", Boolean(mesa));

if (mesa) {
  const nombre = `Mesa ${mesa.numero}`;
  buscar("numero-mesa").textContent = nombre;
  buscar("sucursal-mesa").textContent = SUCURSALES[mesa.sucursal];
  buscar("nombre-mesa").textContent = `${nombre}, ${SUCURSALES[mesa.sucursal]}`;
  buscar("texto-barra").textContent = "Tu pedido";
  buscar("texto-subtotal").textContent = "Total";     // aquí no se le suma envío
  for (const dato of ["letrero-mesa", "abrir-llamada", "barra-pedido"]) buscar(dato).hidden = false;
  for (const parte of document.querySelectorAll("[data-para-llevar]")) parte.hidden = true;
  for (const parte of document.querySelectorAll("[data-para-mesa]")) parte.hidden = false;

  // "¿Se te antoja algo más?" va después de lo que ya pediste, no antes
  buscar("comandas").after(buscar("pedido-vacio"));

  // El código sale de la dirección: si compartes la carta por WhatsApp, no
  // compartes también tu mesa. Solo si la pestaña ya la recuerda; si no pudo
  // guardarla (cookies bloqueadas), se deja para que recargar funcione.
  if (location.search && mesaActual("")) history.replaceState(null, "", location.pathname + location.hash);

  buscar("salir-mesa").addEventListener("click", () => {
    salirDeLaMesa();
    location.replace(location.pathname);   // la misma página, sin mesa
  });
  prepararLlamada();

  // Cerrar la ventana o apagar el teléfono detiene las preguntas; prenderlo las reanuda
  buscar("dialogo-pedido").addEventListener("close", dejarDePreguntar);
  document.addEventListener("visibilitychange", () => (loEstanViendo() ? preguntar() : dejarDePreguntar()));
}


/* ---------- Llamar al mesero ---------- */

function prepararLlamada() {
  const ESPERA = 60_000;         // ms antes de poder repetir el mismo aviso
  const SE_LEE = 8_000;          // ms que el botón dice "Ya le avisamos"
  const dialogo = buscar("dialogo-llamada");
  const mensaje = buscar("mensaje-llamada");
  const boton = buscar("abrir-llamada");
  const textoBoton = buscar("texto-llamada");
  const normal = textoBoton.textContent;
  let regresar;                  // el temporizador que devuelve "Llamar al mesero"

  boton.addEventListener("click", () => {
    mensaje.textContent = "";
    dialogo.showModal();
    dialogo.querySelector("h2").focus();
  });
  buscar("cerrar-llamada").addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("click", (evento) => {
    if (evento.target === dialogo) dialogo.close();   // tocar el fondo oscuro
  });
  jalarParaCerrar(dialogo);

  for (const opcion of dialogo.querySelectorAll("[data-motivo]")) {
    const texto = opcion.textContent;
    opcion.addEventListener("click", async () => {
      if (opcion.hasAttribute("aria-disabled")) return;
      mensaje.textContent = "";
      ocupar(opcion, "Avisando…");
      const respuesta = await mandarLlamada(mesa, opcion.dataset.motivo);
      if (!respuesta.ok) {
        desocupar(opcion, texto);
        mensaje.textContent = respuesta.mensaje;
        return;
      }
      // La hoja se quita sola y lo confirma el botón que tocaste al principio,
      // justo donde tienes el dedo. Al cerrar, el foco también regresa ahí.
      const listo = opcion.dataset.motivo === "cuenta" ? "Ya pedimos tu cuenta" : "Ya le avisamos";
      opcion.textContent = listo;
      opcion.disabled = true;
      setTimeout(() => { opcion.disabled = false; desocupar(opcion, texto); }, ESPERA);
      dialogo.close();
      boton.classList.add("barra-mesa__llamar--avisado");
      cambiarTexto(textoBoton, listo);
      buscar("anuncio-pedido").textContent = listo;
      clearTimeout(regresar);
      regresar = setTimeout(() => {
        boton.classList.remove("barra-mesa__llamar--avisado");
        cambiarTexto(textoBoton, normal);
      }, SE_LEE);
    });
  }
}

/** Mientras se manda algo: cambia el texto y no acepta otro toque. Se usa aria-disabled
 *  y no disabled porque un botón con disabled pierde el foco, y quien va con teclado
 *  tendría que empezar desde arriba si algo falla. */
export function ocupar(boton, texto) {
  boton.setAttribute("aria-disabled", "true");
  boton.textContent = texto;
}

export function desocupar(boton, texto) {
  boton.removeAttribute("aria-disabled");
  boton.textContent = texto;
}

// Un texto se vuelve otro: el poquito de desenfoque hace que se vea como uno que
// cambia y no como dos encimados.
function cambiarTexto(lugar, texto) {
  lugar.textContent = texto;
  lugar.animate([{ opacity: 0, filter: "blur(2px)" }, { opacity: 1, filter: "none" }], { duration: 200, easing: "ease" });
}


/* ---------- Las comandas ---------- */

// Lo que dice el sello según cómo va el pedido en el restaurante
const SELLOS = {
  nuevo: "Por confirmar",
  preparando: "En preparación",   // no "en la cocina": los cócteles y la Torre salen de la barra
  listo: "Ya va a tu mesa",
  entregado: "Servido",
  cancelado: "Cancelado",
};
const TERMINADAS = ["entregado", "cancelado"];

// Lo que se dice junto a la comanda (y en voz alta, con lector de pantalla) cuando cambia
const AVISOS = {
  nuevo: "Tu mesero ya lo tiene. Pasa a tu mesa a confirmarlo.",
  preparando: "Tu mesero lo confirmó. Ya lo están preparando.",
  listo: "Ya está listo. Va para tu mesa.",
  entregado: "Buen provecho.",
  cancelado: "Se canceló este pedido. Si todavía lo quieres, avísale a tu mesero.",
};

const horaDe = (fecha) => new Date(fecha).toLocaleTimeString("es-MX", { timeZone: "America/Mexico_City", hour: "numeric", minute: "2-digit" });

/** Al abrir "Tu pedido": dibuja lo que ya se pidió y pregunta cómo va. */
export function alAbrirPedido() {
  buscar("aviso-comanda").textContent = "";
  dibujarComandas();
  preguntar();
}

/** ¿Ya se mandó algo desde este teléfono? */
export const yaPidio = () => almacen.comandas().length > 0;

// Lo más nuevo, arriba. `clases` dice cuáles se mueven: { folio: "comanda--nueva" }
function dibujarComandas(clases = {}) {
  const comandas = [...almacen.comandas()].reverse();
  buscar("comandas").hidden = comandas.length === 0;
  buscar("lista-comandas").replaceChildren(...comandas.map((c) => crearComanda(c, clases[c.folio])));
  // Con una sola, el total ya está en el papel
  const total = buscar("total-comandas");
  total.hidden = comandas.length < 2;
  total.replaceChildren("Llevas ", crear("strong", "", pesos(comandas.reduce((suma, c) => suma + (c.estado === "cancelado" ? 0 : c.total), 0))));
}

function crearComanda({ pedido, hora, estado, lineas, total }, clase = "") {
  const papel = crear("div", "comanda__papel");

  const cabeza = crear("div", "comanda__cabeza");
  cabeza.append(crear("span", "comanda__mesa", `Mesa ${mesa.numero}`), crear("span", "comanda__folio", `N.º ${String(pedido).padStart(4, "0")}`));

  const platillos = crear("ul", "comanda__lineas");
  for (const { cantidad, nombre, tamano, precio, nota } of lineas) {
    const li = crear("li", "comanda__linea");
    const [seccion, platillo] = nombre.split(" · ");
    const que = crear("span", "comanda__que");
    que.append(...(platillo ? [`${seccion} `, crear("strong", "", platillo)] : [crear("strong", "", nombre)]));
    if (tamano) que.append(` ${tamano}`);
    if (nota) que.append(crear("span", "comanda__nota", nota));
    li.append(crear("span", "comanda__cantidad", String(cantidad)), que, crear("span", "comanda__precio", pesos(precio * cantidad)));
    platillos.append(li);
  }

  const suma = crear("p", "comanda__total");
  suma.append(crear("span", "", "Total"), crear("span", "comanda__precio", pesos(total)));

  const sello = crear("p", "comanda__sello", SELLOS[estado] ?? SELLOS.nuevo);
  sello.dataset.sello = "";

  papel.append(cabeza, crear("p", "comanda__hora", horaDe(hora)), platillos, suma, sello);
  const comanda = crear("li", `comanda comanda--${estado} ${clase}`);
  comanda.append(papel);
  return comanda;
}


/* ---------- ¿Cómo va? ---------- */

// Con la ventana abierta se vuelve a preguntar a los 5 segundos, luego a los 10, a los
// 20… Así ves cambiar el sello sin tocar nada, y quien la deja abierta toda la comida no
// está preguntando todo el tiempo: cada pregunta despierta al servidor, y eso cuesta.
const ESPERAS = [5, 10, 20, 40, 80, 160];   // segundos
let reloj;                                  // el de la siguiente pregunta

const pendientes = () => almacen.comandas().filter((c) => !TERMINADAS.includes(c.estado));
const loEstanViendo = () => buscar("dialogo-pedido").open && document.visibilityState === "visible";

async function preguntar() {
  dejarDePreguntar();
  await ponerAlDia();
  vigilar();
}

function vigilar(vuelta = 0) {
  dejarDePreguntar();
  if (vuelta === ESPERAS.length || !loEstanViendo() || pendientes().length === 0) return;
  const este = setTimeout(async () => {
    await ponerAlDia();
    if (reloj === este) vigilar(vuelta + 1);   // si no, mientras contestaban empezó otra cuenta
  }, ESPERAS[vuelta] * 1000);
  reloj = este;
}

function dejarDePreguntar() {
  clearTimeout(reloj);
  reloj = undefined;
}

/** Pregunta al restaurante y, si algo cambió, vuelve a dibujar las comandas. */
async function ponerAlDia() {
  const antes = pendientes();
  const noticias = await pedirEstados(antes.map((c) => c.folio));
  if (!noticias) return;
  const previas = JSON.stringify(almacen.comandas());
  almacen.actualizarComandas(noticias);
  if (JSON.stringify(almacen.comandas()) === previas) return;
  // Solo se vuelve a sellar la que cambió de estado; si el mesero corrigió una cantidad, el papel cambia y ya
  const selladas = noticias.filter((n) => antes.some((c) => c.folio === n.folio && c.estado !== n.estado));
  dibujarComandas(Object.fromEntries(selladas.map((c) => [c.folio, "comanda--sellada"])));
  if (selladas.length) buscar("aviso-comanda").textContent = AVISOS[selladas.at(-1).estado] ?? "";
}


/** Manda los platillos al restaurante. → { ok: true } o { ok: false, mensaje } */
export async function enviarComanda(lineas) {
  const folio = almacen.folioPara(JSON.stringify(lineas.map((l) => [l.clave, l.cantidad, l.nota])));
  const respuesta = await mandarPedido(mesa, lineas, folio);
  if (!respuesta.ok) return respuesta;
  almacen.anotarComanda(respuesta.comanda);
  dibujarComandas({ [folio]: "comanda--nueva" });
  buscar("aviso-comanda").textContent = AVISOS.nuevo;
  vigilar();
  // El botón de enviar ya no está: el foco pasa a la comanda, para no perderse
  buscar("comandas").querySelector("h3").focus();
  return respuesta;
}
