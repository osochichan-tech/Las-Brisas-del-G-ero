/* =============================================================
   cuenta.js — La cuenta de la mesa (sin tocar la página)

   Cuánto es, con qué billetes se puede pagar y qué sigue después de
   pedirla. Lo que se ve está en cuenta-vista.js.

   Aquí NUNCA se escribe una tarjeta. Si se paga desde el celular, se abre la
   página de la empresa de cobros: ella guarda los números, y ella (no este
   teléfono) le avisa al restaurante que el pago pasó. Si le creyéramos al
   teléfono, cualquiera podría decir "ya pagué".
   Se prueba en pruebas/cuenta-logica.mjs.
   ============================================================= */

import { deLaMesa, hablar, mensajeDe } from "./mesa.js";
import { pesos } from "./pesos.js";

/** Con cuánto puede pagar en efectivo, además de justo: los billetes que completan esa cantidad. */
export function billetes(falta) {
  const redondeos = [50, 100, 500, 1000].map((billete) => Math.ceil(falta / billete) * billete);
  return [...new Set(redondeos)].filter((n) => n > falta).slice(0, 3);
}

/** "032180000118359719" → "032 180 000 118 359 719": así se puede revisar contra la app del banco. */
export const enGrupos = (clabe) => clabe.replace(/(\d{3})(?=\d)/g, "$1 ");

/** Qué pasa después de pedir la cuenta, según cómo dijo que va a pagar. */
export function queSigue({ como, con }, falta) {
  if (como === "transferencia") return "Van a revisar que ya llegó tu transferencia. En cuanto la vean, aquí mismo te avisamos.";
  if (como === "terminal") return "Tu mesero va a tu mesa con la terminal.";
  // Si pidieron algo más después, puede que el billete ya no alcance: mejor no prometer un cambio
  if (con > falta) return `Tu mesero va a tu mesa con ${pesos(con - falta)} de cambio.`;
  return "Tu mesero va a tu mesa a cobrarte.";
}


/* ---------- Hablar con el restaurante ---------- */

/** La cuenta de toda la mesa, no solo lo de este teléfono:
 *  { falta, pagado, lineas, pedida: { como, con } | null, transferencia: { banco, clabe, titular } | null, enLinea }
 *  o null si no se pudo saber. */
export async function leerCuenta(mesa) {
  try {
    const cuenta = await hablar(`cuenta?${new URLSearchParams(deLaMesa(mesa))}`);
    return Number.isInteger(cuenta.falta) ? cuenta : null;
  } catch {
    return null;
  }
}

/** Prepara el pago con tarjeta. → { ok: true, url } (la página de la empresa de cobros) o { ok: false, mensaje }
 *  Se manda el monto que la persona vio: si la cuenta cambió mientras tanto, no se le cobra otra cantidad sin avisarle. */
export async function pagarEnLinea(mesa, monto) {
  try {
    const { url } = await hablar("pagar", { ...deLaMesa(mesa), monto });
    return { ok: true, url };
  } catch (error) {
    return { ok: false, mensaje: mensajeDe(error, "No pudimos abrir el pago. Inténtalo otra vez o escoge otra forma.") };
  }
}
