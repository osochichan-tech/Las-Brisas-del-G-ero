/* =============================================================
   mesa-vista.js — Lo que se ve al pedir desde la mesa

   Solo entra en acción si llegaste con el QR de una mesa. Pone el letrero
   "Mesa 4", la barra de abajo, la hoja para llamar al mesero y las comandas:
   un papelito por cada pedido que ya se mandó, con su sello de cómo va.

   mesa.js decide y habla con el restaurante; aquí se dibuja y se escuchan
   los toques. El pedido en sí (platillos, cantidades, notas) sigue siendo
   cosa de pedido-vista.js, que usa lo que se exporta aquí. La hoja para pagar
   está en cuenta-vista.js.
   ============================================================= */

import { SUCURSALES, almacenDeMesa, mandarLlamada, mandarPedido, mesaActual, pedirEstados, salirDeLaMesa } from "./mesa.js";
import { leerCuenta } from "./cuenta.js";
import { prepararHojaCuenta } from "./cuenta-vista.js";
import { crear } from "./crear.js";
import { jalarParaCerrar } from "./hoja.js";
import { desocupar, estaOcupado, ocupar } from "./ocupar.js";
import { escribirRenglones } from "./papel.js";
import { pesos } from "./pesos.js";
import { crearVigia } from "./vigia.js";

/** { sucursal, numero, codigo }, o null si la carta se abrió sin QR. */
export const mesa = mesaActual(location.search);

/** Dónde se guarda el pedido: en la mesa, aparte; desde casa, donde siempre (undefined). */
export const almacen = mesa ? almacenDeMesa(mesa) : undefined;

const buscar = (dato) => document.querySelector(`[data-${dato}]`);

// Con "Tu pedido" abierto se pregunta cada tanto cómo van los pedidos
const loEstanViendo = () => buscar("dialogo-pedido").open && document.visibilityState === "visible";
const vigia = crearVigia({ preguntar: ponerAlDia, hayQue: () => loEstanViendo() && enCamino().length > 0 });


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

  const confirmar = prepararConfirmacion();
  const abrirCuenta = prepararCuenta(confirmar);
  prepararLlamada(confirmar, abrirCuenta);

  // De regreso de la página de pago: carta.html?cuenta=aprobada (o rechazada). La dirección no es
  // prueba de nada, porque cualquiera la puede escribir: si se pagó o no, lo dice el restaurante.
  const regreso = new URLSearchParams(location.search).get("cuenta");
  if (regreso) abrirCuenta({ aviso: regreso === "rechazada" ? "No pasó el pago. Inténtalo otra vez o escoge otra forma." : "" });

  // El código sale de la dirección: si compartes la carta por WhatsApp, no
  // compartes también tu mesa. Solo si la pestaña ya la recuerda; si no pudo
  // guardarla (cookies bloqueadas), se deja para que recargar funcione.
  if (location.search && mesaActual("")) history.replaceState(null, "", location.pathname + location.hash);

  buscar("salir-mesa").addEventListener("click", () => {
    salirDeLaMesa();
    location.replace(location.pathname);   // la misma página, sin mesa
  });

  // Cerrar la ventana o apagar el teléfono detiene las preguntas; prenderlo las reanuda
  buscar("dialogo-pedido").addEventListener("close", vigia.parar);
  document.addEventListener("visibilitychange", () => (loEstanViendo() ? vigia.ya() : vigia.parar()));
}


/* ---------- Llamar al mesero ---------- */

/** El botón de la barra dice un momento que ya se avisó: es donde tienes el dedo. */
function prepararConfirmacion() {
  const SE_LEE = 8_000;          // ms
  const boton = buscar("abrir-llamada");
  const lugar = buscar("texto-llamada");
  const normal = lugar.textContent;
  let regresar;                  // el temporizador que devuelve "Llamar al mesero"

  return (listo) => {
    boton.classList.add("barra-mesa__llamar--avisado");
    cambiarTexto(lugar, listo);
    buscar("anuncio-pedido").textContent = listo;
    clearTimeout(regresar);
    regresar = setTimeout(() => {
      boton.classList.remove("barra-mesa__llamar--avisado");
      cambiarTexto(lugar, normal);
    }, SE_LEE);
  };
}

function prepararLlamada(confirmar, abrirCuenta) {
  const ESPERA = 60_000;         // ms antes de poder repetir el mismo aviso
  const dialogo = buscar("dialogo-llamada");
  const mensaje = buscar("mensaje-llamada");

  buscar("abrir-llamada").addEventListener("click", () => {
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
    const { motivo } = opcion.dataset;
    const texto = opcion.textContent;
    opcion.addEventListener("click", async () => {
      if (estaOcupado(opcion)) return;
      mensaje.textContent = "";
      if (motivo === "cuenta") {
        ocupar(opcion, "Un momento…");
        if (await abrirCuenta({ quitar: dialogo })) {
          desocupar(opcion, texto);
          return;
        }
      }
      ocupar(opcion, "Avisando…");
      const respuesta = await mandarLlamada(mesa, motivo);
      if (!respuesta.ok) {
        desocupar(opcion, texto);
        mensaje.textContent = respuesta.mensaje;
        return;
      }
      const listo = motivo === "cuenta" ? "Ya pedimos tu cuenta" : "Ya le avisamos";
      opcion.textContent = listo;
      opcion.disabled = true;
      setTimeout(() => { opcion.disabled = false; desocupar(opcion, texto); }, ESPERA);
      dialogo.close();           // la hoja se quita sola, y el foco regresa al botón de la barra
      confirmar(listo);
    });
  }
}

/** Prepara la hoja para pagar. Regresa la función que la abre, que a su vez dice si se pudo: no se puede
 *  sin internet, ni cuando no hay nada anotado en la mesa. Entonces lo que sirve es avisarle al mesero. */
function prepararCuenta(confirmar) {
  const hoja = prepararHojaCuenta({ mesa, almacen, alPedirla: () => confirmar("Ya pedimos tu cuenta") });

  async function abrir({ aviso, quitar } = {}) {
    const cuenta = await leerCuenta(mesa);
    if (!cuenta || (almacen.anotarCuenta(cuenta) === null && cuenta.falta === 0)) return false;
    quitar?.close();             // la ventana desde donde se pidió
    hoja.abrir(cuenta, aviso);
    return true;
  }

  // También se pide desde "Tu pedido", que es donde ves cuánto llevas
  const boton = buscar("pedir-cuenta");
  const pedido = buscar("dialogo-pedido");
  const texto = boton.textContent;
  boton.addEventListener("click", async () => {
    if (estaOcupado(boton)) return;
    ocupar(boton, "Un momento…");
    if (!(await abrir({ quitar: pedido }))) {
      const respuesta = await mandarLlamada(mesa, "cuenta");
      if (respuesta.ok) {
        pedido.close();
        confirmar("Ya pedimos tu cuenta");
      } else buscar("aviso-comanda").textContent = respuesta.mensaje;
    }
    desocupar(boton, texto);
  });

  return abrir;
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

/** "Pagada" sale hasta que ya comiste: si pagas antes, importa más saber si ya viene. */
const pagadaYServida = ({ estado, pagada }) => estado === "entregado" && pagada;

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
  vigia.ya();
}

/** ¿Ya se mandó algo desde este teléfono? */
export const yaPidio = () => almacen.comandas().length > 0;

// Lo más nuevo, arriba. `clases` dice cuáles se mueven: { folio: "comanda--nueva" }
function dibujarComandas(clases = {}) {
  const comandas = [...almacen.comandas()].reverse();
  buscar("comandas").hidden = comandas.length === 0;
  buscar("lista-comandas").replaceChildren(...comandas.map((c) => crearComanda(c, clases[c.folio])));
  const debes = comandas.filter((c) => c.estado !== "cancelado" && !c.pagada);
  // Con una sola, el total ya está en el papel
  const total = buscar("total-comandas");
  total.hidden = debes.length < 2;
  total.replaceChildren("Llevas ", crear("strong", "", pesos(debes.reduce((suma, c) => suma + c.total, 0))));
  buscar("pedir-cuenta").hidden = debes.length === 0;
}

function crearComanda({ pedido, hora, estado, pagada, lineas, total }, clase = "") {
  const papel = crear("div", "comanda__papel");

  const cabeza = crear("div", "comanda__cabeza");
  cabeza.append(crear("span", "comanda__mesa", `Mesa ${mesa.numero}`), crear("span", "comanda__folio", `N.º ${String(pedido).padStart(4, "0")}`));

  const platillos = crear("ul", "comanda__lineas");
  escribirRenglones(platillos, lineas);

  const suma = crear("p", "comanda__total");
  suma.append(crear("span", "", "Total"), crear("span", "comanda__precio", pesos(total)));

  const yaPagaste = pagadaYServida({ estado, pagada });
  const sello = crear("p", "comanda__sello", yaPagaste ? "Pagada" : (SELLOS[estado] ?? SELLOS.nuevo));
  sello.dataset.sello = "";

  papel.append(cabeza, crear("p", "comanda__hora", horaDe(hora)), platillos, suma, sello);
  const comanda = crear("li", `comanda comanda--${yaPagaste ? "pagada" : estado} ${clase}`);
  comanda.append(papel);
  return comanda;
}


/* ---------- ¿Cómo va? ---------- */

/** Las que todavía van a cambiar solas: por esas se vuelve a preguntar. */
const enCamino = () => almacen.comandas().filter((c) => !TERMINADAS.includes(c.estado));

/** Pregunta al restaurante y, si algo cambió, vuelve a dibujar las comandas. */
async function ponerAlDia() {
  // Las ya servidas también, pero solo de paso: puede que ya estén pagadas
  const antes = almacen.comandas().filter((c) => c.estado !== "cancelado" && !pagadaYServida(c));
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
  vigia.esperar();
  // El botón de enviar ya no está: el foco pasa a la comanda, para no perderse
  buscar("comandas").querySelector("h3").focus();
  return respuesta;
}
