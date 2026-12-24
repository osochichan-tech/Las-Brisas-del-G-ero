/* =============================================================
   cuenta-vista.js — La hoja "¿Cómo vas a pagar?"

   Va por pasos, y solo se ve uno a la vez (los <section data-paso> de
   carta.html):

     escoger ──▶ efectivo ───────┐
        │  ├───▶ transferencia ──┼──▶ pedida ──▶ pagada
        │  └───▶ (tarjeta en mesa) ┘
        └──▶ la página de la empresa de cobros, y de regreso

   De "pedida" a "pagada" no se pasa desde este teléfono: lo dice el
   restaurante cuando alguien recibe el dinero, o cuando la empresa de cobros
   avisa que el pago pasó.

   cuenta.js hace las cuentas y habla con el restaurante; aquí se dibuja.
   ============================================================= */

import { billetes, enGrupos, leerCuenta, pagarEnLinea, queSigue } from "./cuenta.js";
import { crear } from "./crear.js";
import { cambiarSinBrincar, jalarParaCerrar } from "./hoja.js";
import { mandarLlamada } from "./mesa.js";
import { desocupar, estaOcupado, ocupar } from "./ocupar.js";
import { escribirRenglones } from "./papel.js";
import { soloDigitos } from "./pedido.js";
import { pesos } from "./pesos.js";
import { crearVigia } from "./vigia.js";

const TITULOS = {
  escoger: "¿Cómo vas a pagar?",
  efectivo: "¿Con cuánto vas a pagar?",
  transferencia: "Por transferencia",
  pedida: "Ya pedimos tu cuenta",
  pagada: "Tu cuenta ya está pagada",
};

/** Prepara la hoja. alPedirla se llama al cerrarla, si desde ahí se pidió la cuenta. */
export function prepararHojaCuenta({ mesa, almacen, alPedirla }) {
  const dialogo = document.querySelector("[data-dialogo-cuenta]");
  const buscar = (dato) => dialogo.querySelector(`[data-${dato}]`);
  const titulo = dialogo.querySelector("h2");
  const mensaje = buscar("mensaje-cuenta");
  const formaEfectivo = dialogo.querySelector("[data-paso=efectivo]");
  const otraCantidad = buscar("otra-cantidad");

  let cuenta;              // lo último que contestó el restaurante
  let paso;                // cuál se está viendo
  let sePidio = false;     // ¿se pidió desde que se abrió la hoja?

  const loEstanViendo = () => dialogo.open && document.visibilityState === "visible";
  const vigia = crearVigia({ preguntar: actualizar, hayQue: () => loEstanViendo() && paso === "pedida" });


  /* ---------- Abrir y cerrar ---------- */

  /** aviso: por qué no pasó el pago del que vienen de regreso. */
  function abrir(leida, aviso = "") {
    sePidio = false;
    paso = undefined;
    dialogo.querySelector("details").open = false;
    mostrar(leida);
    if (aviso) irA("escoger");   // aunque ya hubieran pedido la cuenta: lo que quieren es pagar de otra forma
    mensaje.textContent = aviso;
    dialogo.showModal();
    titulo.focus();
    vigia.esperar();
  }

  dialogo.addEventListener("click", (evento) => {
    if (evento.target === dialogo) dialogo.close();   // tocar el fondo oscuro
  });
  buscar("cerrar-cuenta").addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("close", () => {
    vigia.parar();
    if (sePidio) alPedirla();
  });
  jalarParaCerrar(dialogo);
  buscar("mesa-pagada").textContent = `Mesa ${mesa.numero}`;

  // Al regresar de la app del banco, o de la página de pago con la flecha de "atrás", se pone al día
  document.addEventListener("visibilitychange", () => (loEstanViendo() ? vigia.ya() : vigia.parar()));
  addEventListener("pageshow", (evento) => {
    if (evento.persisted && loEstanViendo()) vigia.ya();
  });


  /* ---------- Lo que se ve ---------- */

  async function actualizar() {
    const leida = await leerCuenta(mesa);
    if (leida && dialogo.open) mostrar(leida);   // sin internet se queda lo que ya se veía
  }

  /** Dibuja la cuenta y, si algo cambió en el restaurante, pasa al paso que toca. */
  function mostrar(leida) {
    const otroTotal = leida.falta !== cuenta?.falta;
    cuenta = leida;

    const pago = almacen.anotarCuenta(cuenta);
    if (cuenta.falta === 0) {
      if (pago === null) return dialogo.close();     // le cancelaron todo: no hay nada que pagar
      buscar("pago").textContent = pago ? pesos(pago) : "";
      return irA("pagada");
    }

    buscar("cuanto-falta").textContent = pesos(cuenta.falta);
    buscar("texto-falta").textContent = cuenta.pagado ? "Falta" : "Tu cuenta";
    buscar("ya-dieron").textContent = cuenta.pagado ? `Ya dieron ${pesos(cuenta.pagado)} de ${pesos(cuenta.pagado + cuenta.falta)}` : "";
    escribirRenglones(buscar("lineas-cuenta"), cuenta.lineas);
    dialogo.querySelector("[data-como=transferencia]").hidden = !cuenta.transferencia;
    dialogo.querySelector("[data-como=enlinea]").hidden = !cuenta.enLinea;
    if (otroTotal) dibujarBilletes();
    if (cuenta.pedida) buscar("que-sigue").textContent = queSigue(cuenta.pedida, cuenta.falta);

    if (!paso || paso === "pagada") irA(cuenta.pedida ? "pedida" : "escoger");
    else if (paso === "pedida" && !cuenta.pedida) irA("escoger");
  }

  function irA(nuevo) {
    if (nuevo === paso) return;
    // ¿El cambio es por un botón de la hoja, que ya no se va a ver?
    const loPidieron = dialogo.contains(document.activeElement) && document.activeElement.closest("[data-paso], [data-otra-forma]");
    cambiarSinBrincar(dialogo, () => {
      paso = nuevo;
      dialogo.dataset.va = paso;                     // el CSS esconde el total cuando ya está pagada
      titulo.textContent = paso === "pedida" && cuenta.pedida.como === "transferencia" ? "Ya avisamos de tu pago" : TITULOS[paso];
      mensaje.textContent = "";
      for (const parte of dialogo.querySelectorAll("[data-paso]")) parte.hidden = parte.dataset.paso !== paso;
      buscar("otra-forma").hidden = paso === "escoger" || paso === "pagada";
    });
    buscar("anuncio-cuenta").textContent = "";
    if (!dialogo.open) return;
    dialogo.querySelector(`[data-paso=${paso}]`).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease" });
    // Si lo pidieron, el foco pasa al título. Si el cambio llegó solo, nada más se avisa
    if (loPidieron) titulo.focus();
    else buscar("anuncio-cuenta").textContent = titulo.textContent;
  }

  function dibujarBilletes() {
    const opciones = [[cuenta.falta, "Justo"], ...billetes(cuenta.falta).map((n) => [n, pesos(n)]), ["otro", "Otro"]];
    buscar("billetes").replaceChildren(...opciones.map(([valor, texto]) => {
      const radio = crear("input");
      Object.assign(radio, { type: "radio", name: "con", value: valor });
      const opcion = crear("label", "opcion");
      opcion.append(radio, texto);
      return opcion;
    }));
    otraCantidad.hidden = true;
  }


  /* ---------- Cómo va a pagar ---------- */

  for (const boton of dialogo.querySelectorAll("[data-como]")) {
    boton.addEventListener("click", () => {
      const { como } = boton.dataset;
      if (como === "terminal") pedir(boton, { como, con: null });
      else if (como === "enlinea") irAPagar(boton);
      else {
        if (como === "transferencia") dibujarBanco();
        irA(como);
      }
    });
  }
  buscar("otra-forma").addEventListener("click", () => irA("escoger"));

  /** Le avisa al restaurante. Mientras, el botón que se tocó dice "Avisando…". */
  async function pedir(boton, pago) {
    const respuesta = await conCalma(boton, "Avisando…", () => mandarLlamada(mesa, "cuenta", pago));
    if (!respuesta?.ok) return;
    sePidio = true;
    cuenta = { ...cuenta, pedida: pago };
    buscar("que-sigue").textContent = queSigue(pago, cuenta.falta);
    irA("pedida");
    vigia.esperar();
  }

  async function irAPagar(boton) {
    const respuesta = await conCalma(boton, "Abriendo el pago…", () => pagarEnLinea(mesa, cuenta.falta));
    if (respuesta?.ok) location.assign(respuesta.url);
    else if (respuesta) actualizar();                // por si no se pudo porque la cuenta cambió
  }

  /** Ocupa el botón mientras contesta el restaurante. Un segundo toque no manda nada (regresa undefined). */
  async function conCalma(boton, texto, mandar) {
    if (estaOcupado(boton)) return undefined;
    const lugar = boton.querySelector("span") ?? boton;   // en "Con tarjeta" cambia nada más la línea de abajo
    const normal = lugar.textContent;
    mensaje.textContent = "";
    ocupar(boton, texto, lugar);
    const respuesta = await mandar();
    desocupar(boton, normal, lugar);
    if (!respuesta.ok) mensaje.textContent = respuesta.mensaje;
    return respuesta;
  }


  /* ---------- En efectivo ---------- */

  formaEfectivo.addEventListener("change", () => {
    const esOtro = formaEfectivo.elements.con.value === "otro";
    if (esOtro !== otraCantidad.hidden) return;      // ya estaba como debe
    cambiarSinBrincar(dialogo, () => { otraCantidad.hidden = !esOtro; });
    if (esOtro) formaEfectivo.elements.otra.focus();
  });

  formaEfectivo.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const { con: escogido, otra } = formaEfectivo.elements;
    // Es opcional: sin escoger nada, el mesero lleva la cuenta y ya
    const con = Number(escogido.value === "otro" ? soloDigitos(otra.value) : escogido.value) || null;
    if (con && con < cuenta.falta) {
      mensaje.textContent = `Con ${pesos(con)} no alcanza: son ${pesos(cuenta.falta)}.`;
      otra.focus();
      return;
    }
    pedir(formaEfectivo.querySelector("[type=submit]"), { como: "efectivo", con });
  });


  /* ---------- Por transferencia ---------- */

  function dibujarBanco() {
    const { banco, clabe, titular } = cuenta.transferencia;
    buscar("clabe").textContent = enGrupos(clabe);
    buscar("banco").textContent = banco;
    buscar("titular").textContent = titular;
    buscar("concepto").textContent = `Mesa ${mesa.numero}`;
  }

  const copiar = buscar("copiar-clabe");
  copiar.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(cuenta.transferencia.clabe);
      buscar("copiada").textContent = "Copiada";
    } catch {
      // El navegador no dejó: se marca el número para copiarlo a mano
      getSelection().selectAllChildren(buscar("clabe"));
      buscar("copiada").textContent = "Mantén el dedo en el número para copiarlo";
    }
    setTimeout(() => { buscar("copiada").textContent = ""; }, 4000);
  });

  const yaTransferi = buscar("ya-transferi");
  yaTransferi.addEventListener("click", () => pedir(yaTransferi, { como: "transferencia", con: null }));

  return { abrir };
}
