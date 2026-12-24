/* =============================================================
   mesa.js — Pedir desde la mesa (sin tocar la página)

   Cada mesa tiene un QR que abre la carta así:
     carta.html?sucursal=cubitos&mesa=4&codigo=7kq2m
   Con eso la página sabe dónde estás y, en vez de pedirte dirección y
   abrir WhatsApp, le manda tu pedido al mesero.

   ¿Para qué el "codigo"? Es distinto en cada mesa. Sin él, cualquiera
   podría escribir mesa=5 desde su casa y mandar pedidos falsos. No es
   perfecto (alguien puede tomarle foto al QR); por eso el mesero confirma
   cada pedido en la mesa antes de que lo preparen.

   Aquí se decide, se guarda y se habla con el restaurante. Lo que se ve
   está en mesa-vista.js. Se prueba en pruebas/mesa-logica.mjs.
   ============================================================= */

import { URL_FLOOT } from "./floot-config.js";
import { partesDe } from "./pedido.js";

export const SUCURSALES = { cubitos: "Cubitos", plutarco: "Plutarco" };

const CLAVE_PESTANA = "brisas-mesa";
const CLAVE_CUENTA = "brisas-cuenta-mesa";
const VIGENCIA = 6 * 60 * 60 * 1000;   // 6 horas: lo que ya es de otra visita no se muestra
const ESPERA_MAXIMA = 12000;           // ms antes de decir que no se pudo


/* ---------- ¿En qué mesa estás? ---------- */

/** "?sucursal=cubitos&mesa=4&codigo=7kq2m" → { sucursal, numero, codigo }, o null si no es un QR nuestro. */
export function leerMesa(busqueda) {
  const datos = new URLSearchParams(busqueda);
  const numero = datos.get("mesa") ?? "";
  if (!/^\d{1,2}$/.test(numero)) return null;
  return revisarMesa({ sucursal: datos.get("sucursal"), numero: Number(numero), codigo: datos.get("codigo") });
}

// Lo que viene de la dirección o de la memoria lo pudo escribir cualquiera: se revisa todo.
// El typeof hace falta: test(null) revisa el texto "null"… ¡que tiene 4 letras y pasaría!
function revisarMesa({ sucursal, numero, codigo }) {
  const bien = Object.hasOwn(SUCURSALES, sucursal)
    && Number.isInteger(numero) && numero >= 1 && numero <= 99
    && typeof codigo === "string" && /^[a-z0-9]{4,12}$/.test(codigo);
  return bien ? { sucursal, numero, codigo } : null;
}

/** La mesa de esta pestaña: la del QR recién escaneado o, si no, la que ya tenía.
 *  Se usa sessionStorage (y no localStorage) porque se borra al cerrar la pestaña:
 *  mañana, desde tu casa, la carta vuelve a ser la de siempre. */
export function mesaActual(busqueda, pestana) {
  const delQR = leerMesa(busqueda);
  try {
    const memoria = pestana ?? globalThis.sessionStorage;
    if (!delQR) return revisarMesa(JSON.parse(memoria.getItem(CLAVE_PESTANA)));
    memoria.setItem(CLAVE_PESTANA, JSON.stringify(delQR));
  } catch {
    // Sin memoria (cookies bloqueadas) o con basura adentro: solo cuenta el QR
  }
  return delQR;
}

export function salirDeLaMesa() {
  sessionStorage.removeItem(CLAVE_PESTANA);
}


/* ---------- Lo que se guarda en el teléfono ----------
   Aparte del pedido a domicilio, para no revolverlos. Va en localStorage
   porque la gente vuelve a escanear el QR, y cada vez se abre otra pestaña. */

export function almacenDeMesa(mesa, almacen, reloj = Date.now) {
  const quien = `${mesa.sucursal}/${mesa.numero}`;
  let cuenta = leer();

  function leer() {
    try {
      const datos = JSON.parse((almacen ?? globalThis.localStorage).getItem(CLAVE_CUENTA));
      if (datos.mesa === quien && reloj() - datos.hora < VIGENCIA) return datos;
    } catch {
      // Nada guardado, o no se puede leer: se empieza en blanco
    }
    return { mesa: quien, pedido: null, comandas: [], intento: null };
  }

  function guardar(cambios) {
    cuenta = { ...cuenta, ...cambios, hora: reloj() };
    try {
      (almacen ?? globalThis.localStorage).setItem(CLAVE_CUENTA, JSON.stringify(cuenta));
    } catch {
      // Sigue en la memoria mientras la página esté abierta
    }
  }

  return {
    // Estos dos se llaman como los de localStorage: por eso cargarPedido y
    // guardarPedido (pedido.js) pueden usar este almacén sin saber de mesas.
    getItem: () => cuenta.pedido,
    setItem: (_, texto) => guardar({ pedido: texto }),

    /** Los pedidos que ya se mandaron desde este teléfono, del primero al último. */
    comandas: () => cuenta.comandas,
    anotarComanda: (comanda) => guardar({ comandas: [...cuenta.comandas, comanda], intento: null }),
    actualizarComandas(noticias) {
      const comandas = cuenta.comandas.map((c) => ({ ...c, ...noticias.find((n) => n.folio === c.folio) }));
      guardar({ comandas });
    },

    /** Anota lo que debe la mesa y dice cuánto se pagó si ya está pagada, o null si no.
     *  "No debe nada" también pasa cuando apenas te sentaste: solo está pagada si antes sí debía. */
    anotarCuenta({ falta, pagado }) {
      if (falta > 0) guardar({ debe: true, pago: null });
      else if (cuenta.debe) {
        const todoCancelado = cuenta.comandas.length > 0 && cuenta.comandas.every((c) => c.estado === "cancelado");
        const comandas = cuenta.comandas.map((c) => ({ ...c, pagada: true }));
        guardar({ debe: false, pago: todoCancelado ? null : pagado, comandas });
      }
      return cuenta.pago ?? null;
    },

    /** Un número único para este pedido. Si la red falla justo cuando el pedido ya
     *  había llegado y lo mandas otra vez, va con el mismo folio y el restaurante sabe
     *  que es el mismo. Si cambias algo, es otro pedido y lleva otro folio. */
    folioPara(contenido) {
      if (cuenta.intento?.contenido !== contenido) {
        guardar({ intento: { contenido, folio: crypto.randomUUID() } });
      }
      return cuenta.intento.folio;
    },
  };
}


/* ---------- Hablar con el restaurante ---------- */

/** Cómo le dice el servidor a la mesa. El código demuestra que alguien escaneó el QR. */
export const deLaMesa = ({ sucursal, numero, codigo }) => ({ sucursal, mesa: numero, codigo });

/** Lo que se manda: qué platillo, cuánto y la nota. Ni nombres ni precios: el
 *  servidor los busca en la carta, así nadie puede mandar un pulpo a $1.
 *  Regresa null si algún platillo no trae id (con la carta de respaldo). */
export function armarEnvio(mesa, lineas, folio) {
  const pedidas = lineas.map(({ clave, cantidad, nota }) => {
    const { base, tamano, opcion } = partesDe(clave);
    return { id: Number(base.replace("id:", "")), tamano, opcion, cantidad, nota: nota.trim() };
  });
  if (pedidas.some(({ id }) => !Number.isInteger(id))) return null;
  return { ...deLaMesa(mesa), folio, lineas: pedidas };
}

// Qué decirle a la persona según lo que contestó el servidor
const QUE_HACER = {
  mesa: "El código de esta mesa ya cambió. Vuelve a escanear el QR o avísale a tu mesero.",
  carta: "Algo de tu pedido cambió en la carta. Recarga la página y revísalo.",
  muchos: "Ya mandaste varios pedidos seguidos. Espera un momento o avísale a tu mesero.",
  cuenta: "Tu cuenta acaba de cambiar. Revísala y vuelve a intentarlo.",
};

/** El mensaje para esa falla, o `siNo` si no sabemos qué pasó (casi siempre, el internet). */
export const mensajeDe = (error, siNo) => QUE_HACER[error.codigo] ?? siNo;

/** → { ok: true, comanda } o { ok: false, mensaje } (nunca lanza un error). */
export async function mandarPedido(mesa, lineas, folio) {
  const NO_SE_PUDO = "No pudimos mandar tu pedido. Inténtalo otra vez o enséñale esta pantalla a tu mesero.";
  const envio = armarEnvio(mesa, lineas, folio);
  if (!envio) return { ok: false, mensaje: NO_SE_PUDO };
  try {
    // Nos quedamos con lo que anotó el restaurante, no con lo que traía la página
    const { pedido, hora, total, lineas: anotadas } = await hablar("pedido", envio);
    return { ok: true, comanda: { folio, pedido, estado: "nuevo", hora, total, lineas: anotadas } };
  } catch (error) {
    return { ok: false, mensaje: mensajeDe(error, NO_SE_PUDO) };
  }
}

/** motivo: "mesero" (que venga) o "cuenta", y en ese caso cómo va a pagar: { como: "efectivo", con: 700 }.
 *  → { ok: true } o { ok: false, mensaje } */
export async function mandarLlamada(mesa, motivo, pago) {
  try {
    await hablar("llamada", { ...deLaMesa(mesa), motivo, ...pago });
    return { ok: true };
  } catch (error) {
    return { ok: false, mensaje: mensajeDe(error, "No pudimos avisarle. Hazle una seña a tu mesero.") };
  }
}

/** Cómo van los pedidos de este teléfono: [{ folio, estado, total, lineas }], o null si no se pudo saber. */
export async function pedirEstados(folios) {
  if (!folios.length) return null;
  try {
    return (await hablar(`estado?folios=${encodeURIComponent(folios.join(","))}`)).pedidos;
  } catch {
    return null;
  }
}

/** Sin cuerpo pregunta (GET); con cuerpo manda (POST). Lanza un error con su `codigo` si el servidor dijo que no. */
export async function hablar(ruta, cuerpo) {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), ESPERA_MAXIMA);
  try {
    const respuesta = await fetch(`${URL_FLOOT}/mesa/${ruta}`, {
      ...(cuerpo && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }),
      signal: control.signal,
    });
    const datos = await respuesta.json();
    if (!respuesta.ok) throw Object.assign(new Error(`HTTP ${respuesta.status}`), { codigo: datos.error });
    return datos;
  } finally {
    clearTimeout(temporizador);
  }
}
