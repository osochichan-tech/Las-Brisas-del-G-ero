/* =============================================================
   pedido.js — La lógica del pedido (sin tocar la página)

   Aquí vive todo lo que se puede decidir solo con datos:
   agregar platillos, cambiar cantidades, revisar que falte algo,
   armar el mensaje de WhatsApp y saber si el local está abierto.

   Regla de este archivo: las funciones son "puras". Reciben un
   pedido y regresan uno NUEVO; nunca cambian el que les dieron.
   Así es fácil probarlas (pruebas/pedido-logica.mjs) y la vista
   (pedido-vista.js) solo tiene que dibujar lo que aquí se decide.
   ============================================================= */

import { opcionesDe } from "./opciones.js";
import { pesos } from "./pesos.js";

const CLAVE_ALMACEN = "brisas-pedido";
const VERSION = 1;
const TELEFONO = "527712211301"; // 52 (México) + número del negocio
const ABRE = 9;   // 9:00 am
const CIERRA = 19; // 7:00 pm (a las 19:00 ya está cerrado)

/** Identifica qué se pidió: "platillo|tamaño" o "platillo|tamaño|opción"
 *  (la nota se compara aparte, en agregar).
 *  Con Supabase usamos el id; el respaldo (data/carta.json) no trae ids,
 *  así que ahí usamos categoría + nombre ("Camarón" hay en 5 categorías). */
export function claveDe(platillo, tamano, categoria, opcion) {
  const base = platillo.id != null
    ? `id:${platillo.id}`
    : `nombre:${categoria?.id ? `${categoria.id}/` : ""}${platillo.nombre}`;
  return `${base}|${tamano ?? ""}${opcion ? `|${opcion}` : ""}`;
}

/** Lo contrario de claveDe: "id:12|Chico|A la diabla" → { base: "id:12", tamano: "Chico", opcion: "A la diabla" } */
export function partesDe(clave) {
  const [base, tamano, opcion] = sinNumero(clave).split("|");
  return { base, tamano: tamano || null, opcion: opcion || null };
}

/** Nombre que lee la cocina: "Cócteles · Camarón" y no solo "Camarón".
 *  Si había que escoger, solo lo escogido: "Camarones · A la diabla". */
export function nombreDe(platillo, categoria, opcion) {
  const nombre = opcion
    ? opcionesDe(platillo, categoria).opciones.find((o) => o.texto === opcion).nombre
    : platillo.nombre;
  return categoria?.nombre ? `${categoria.nombre} · ${nombre}` : nombre;
}

export function pedidoVacio() {
  return {
    lineas: [],
    entrega: {
      modo: "domicilio", nombre: "", direccion: "", referencias: "",
      ubicacion: null, pago: "efectivo", pagaCon: "", sucursal: null,
    },
  };
}

/* ---------- Guardar en el navegador ----------
   localStorage puede fallar (modo privado, almacenamiento lleno) o traer
   datos viejos o rotos. En cualquiera de esos casos empezamos un pedido
   vacío en lugar de romper la página. */

// Ojo: con las cookies bloqueadas, solo LEER globalThis.localStorage ya lanza
// un error. Por eso no va como valor por defecto del parámetro (eso corre
// fuera del try): se lee aquí adentro.
const almacenDelNavegador = () => globalThis.localStorage;

export function cargarPedido(almacen) {
  try {
    const datos = JSON.parse((almacen ?? almacenDelNavegador()).getItem(CLAVE_ALMACEN));
    if (!datos || datos.version !== VERSION || !Array.isArray(datos.lineas)) return pedidoVacio();
    return { lineas: datos.lineas, entrega: { ...pedidoVacio().entrega, ...datos.entrega } };
  } catch {
    return pedidoVacio();
  }
}

export function guardarPedido(pedido, almacen) {
  try {
    (almacen ?? almacenDelNavegador()).setItem(CLAVE_ALMACEN, JSON.stringify({ version: VERSION, ...pedido }));
  } catch {
    // Sin almacén el pedido sigue funcionando en memoria mientras la página esté abierta.
  }
}

/* ---------- Cambiar el pedido ---------- */

const limitar = (n) => Math.min(99, Math.max(1, Math.round(Number(n)) || 1));

// Regresa un pedido nuevo con la línea `clave` cambiada por `cambiar(linea)`
function cambiarLinea(pedido, clave, cambiar) {
  return { ...pedido, lineas: pedido.lineas.map((l) => (l.clave === clave ? cambiar(l) : l)) };
}

const notaDe = (linea) => (linea.nota ?? "").trim();

// Una empanada normal y otra "sin cebolla" son dos líneas del mismo platillo. Para
// no repetir clave, la segunda lleva un número al final: "id:12|" y "id:12||#2".
const sinNumero = (clave) => clave.replace(/\|#\d+$/, "");

/** Suma el platillo a su línea si ya está con la misma nota; si no, hace otra línea. */
export function agregar(pedido, { clave, nombre, tamano, precio, nota = "" }, cantidad = 1) {
  const igual = pedido.lineas.find((l) => sinNumero(l.clave) === clave && notaDe(l) === nota.trim());
  if (igual) {
    return cambiarLinea(pedido, igual.clave, (l) => ({ ...l, cantidad: limitar(l.cantidad + cantidad) }));
  }
  let claveLibre = clave;
  for (let n = 2; pedido.lineas.some((l) => l.clave === claveLibre); n++) claveLibre = `${clave}|#${n}`;
  const linea = { clave: claveLibre, nombre, tamano: tamano ?? null, precio, cantidad: limitar(cantidad), nota: nota.trim() };
  return { ...pedido, lineas: [...pedido.lineas, linea] };
}

export function cambiarCantidad(pedido, clave, cantidad) {
  return cambiarLinea(pedido, clave, (l) => ({ ...l, cantidad: limitar(cantidad) }));
}

export function quitar(pedido, clave) {
  return { ...pedido, lineas: pedido.lineas.filter((l) => l.clave !== clave) };
}

export function ponerNota(pedido, clave, nota) {
  return cambiarLinea(pedido, clave, (l) => ({ ...l, nota }));
}

/** Borra los platillos pero recuerda nombre, dirección, etc. para el siguiente pedido. */
export function vaciar(pedido) {
  return { ...pedido, lineas: [] };
}

/** Quita lo que ya se mandó a la mesa. Si mientras viajaba el pedido agregaste
 *  algo más, eso se queda (vaciar lo habría perdido). */
export function descontar(pedido, enviadas) {
  const lineas = pedido.lineas.flatMap((l) => {
    const quedan = l.cantidad - (enviadas.find((e) => e.clave === l.clave)?.cantidad ?? 0);
    return quedan > 0 ? [{ ...l, cantidad: quedan }] : [];
  });
  return { ...pedido, lineas };
}

/** Cuántos platillos y cuánto suman (sin contar los que ya no están en la carta). */
export function cuenta(pedido) {
  let platillos = 0, subtotal = 0;
  for (const l of pedido.lineas) {
    if (l.noDisponible) continue;
    platillos += l.cantidad;
    subtotal += l.cantidad * l.precio;
  }
  return { platillos, subtotal };
}

/** Texto de la barra de abajo: "3 platillos · $318". Si nada de lo guardado
 *  sigue en la carta, lo dice en vez de "0 platillos · $0". */
export function resumenCuenta(pedido) {
  const { platillos, subtotal } = cuenta(pedido);
  if (platillos === 0) return "Platillos no disponibles";
  return `${platillos} ${platillos === 1 ? "platillo" : "platillos"} · $${subtotal}`;
}

/* ---------- Ponerse al día con la carta ----------
   El pedido guardado puede ser de ayer: si el dueño cambió un precio,
   usamos el de hoy; si quitó el platillo, lo marcamos como no disponible. */

export function sincronizar(pedido, carta) {
  const lineas = pedido.lineas.map((linea) => {
    const clave = sinNumero(linea.clave);
    const { tamano, opcion } = partesDe(clave);
    for (const categoria of carta.categorias) {
      const platillo = categoria.platillos.find((p) => claveDe(p, tamano, categoria, opcion) === clave);
      if (!platillo) continue;
      if (opcion && !opcionesDe(platillo, categoria)?.opciones.some((o) => o.texto === opcion)) break; // ya no lo hacen así
      const indice = tamano && categoria.tamanos ? categoria.tamanos.indexOf(tamano) : 0;
      const precio = platillo.precios[indice];
      if (precio == null) break; // ese tamaño ya no existe
      const { noDisponible, ...resto } = linea;
      return { ...resto, nombre: nombreDe(platillo, categoria, opcion), precio };
    }
    return { ...linea, noDisponible: true };
  });
  return { ...pedido, lineas };
}

/* ---------- Antes de enviar ----------
   Regresa {ok:true} o el primer campo que falta, con un mensaje amable.
   La vista usa `campo` para poner el foco justo ahí. */

export function revisarEnvio(pedido) {
  const e = pedido.entrega;
  const lleno = (texto) => Boolean(texto && texto.trim());
  if (pedido.lineas.length === 0) return { ok: false, campo: "lineas", mensaje: "Aún no agregas platillos." };
  if (!pedido.lineas.some((l) => !l.noDisponible)) {
    return { ok: false, campo: "lineas", mensaje: "Ninguno de tus platillos está disponible ahora." };
  }
  if (!lleno(e.nombre)) return { ok: false, campo: "nombre", mensaje: "Escribe tu nombre." };
  if (e.modo === "domicilio" && !lleno(e.direccion)) {
    return { ok: false, campo: "direccion", mensaje: "Escribe la dirección de entrega." };
  }
  if (e.modo === "recoger" && !e.sucursal) {
    return { ok: false, campo: "sucursal", mensaje: "Elige en qué sucursal pasas a recoger." };
  }
  return { ok: true };
}

/* ---------- El mensaje ----------
   Arriba lo de la cocina, abajo lo del repartidor: así el dueño
   puede reenviarlo completo. Los *asteriscos* son negritas en WhatsApp. */

/** Deja solo los números de un texto: "$1,000 pesos" → "1000". */
export const soloDigitos = (texto) => String(texto ?? "").replace(/\D/g, "");

export function armarMensaje(pedido) {
  const e = pedido.entrega;
  const renglones = ["🦐 *PEDIDO – Las Brisas del Güero*", ""];

  for (const l of pedido.lineas) {
    if (l.noDisponible) continue;
    const tamano = l.tamano ? ` (${l.tamano})` : "";
    renglones.push(`${l.cantidad} × ${l.nombre}${tamano} — ${pesos(l.cantidad * l.precio)}`);
    if (notaDe(l)) renglones.push(`   Nota: ${notaDe(l)}`);
  }

  renglones.push("", `*Subtotal: ${pesos(cuenta(pedido).subtotal)}*`);

  if (e.modo === "domicilio") {
    renglones.push("Envío: por confirmar", "", "📍 *ENTREGA A DOMICILIO*");
    renglones.push(`Nombre: ${e.nombre.trim()}`, `Dirección: ${e.direccion.trim()}`);
    if (e.referencias && e.referencias.trim()) renglones.push(`Referencias: ${e.referencias.trim()}`);
    if (e.ubicacion) renglones.push(`Ubicación: ${e.ubicacion}`);
  } else {
    renglones.push("", "🏪 *PASA A RECOGER*", `Sucursal: ${e.sucursal}`, `Nombre: ${e.nombre.trim()}`);
  }

  // "¿Con cuánto pagas?" solo importa a domicilio y en efectivo (el repartidor
  // lleva cambio). Nos quedamos solo con los dígitos: "500 pesos" → 500.
  const monto = soloDigitos(e.pagaCon);
  const pagaCon = e.modo === "domicilio" && e.pago === "efectivo" && Number(monto) > 0
    ? ` (paga con ${pesos(Number(monto))})` : "";
  renglones.push(`Pago: ${e.pago}${pagaCon}`);
  renglones.push("", "Quedo pendiente de que me confirmen el total. ¡Gracias!");
  return renglones.join("\n");
}

/** encodeURIComponent convierte & # ? emojis y saltos de línea a %XX,
 *  para que WhatsApp reciba el texto completo y no lo corte. */
export function enlaceWhatsApp(pedido) {
  return `https://wa.me/${TELEFONO}?text=${encodeURIComponent(armarMensaje(pedido))}`;
}

/** ¿Está abierto? Se usa la hora de Pachuca aunque el teléfono tenga otra zona. */
export function estaAbierto(fecha = new Date()) {
  const hora = Number(new Intl.DateTimeFormat("es-MX", {
    timeZone: "America/Mexico_City", hour: "numeric", hourCycle: "h23",
  }).format(fecha));
  return hora >= ABRE && hora < CIERRA;
}
