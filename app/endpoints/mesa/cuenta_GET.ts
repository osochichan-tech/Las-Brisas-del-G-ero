// =============================================================================
// /_api/mesa/cuenta?sucursal=…&mesa=…&codigo=… — Cuánto falta por pagar en una
// mesa y cómo se puede. La lee la hoja "La cuenta" de la carta (js/cuenta.js).
// =============================================================================
import { leerBanco } from "../../helpers/caja";
import { mesaSchema } from "../../helpers/comanda";
import { cuentaDelCliente } from "../../helpers/cuentaDelCliente";
import { buscarMesa, leerTablero } from "../../helpers/mesas";
import { paraLaPagina, responder } from "../../helpers/paraLaPagina";
import type { OutputType } from "./cuenta_GET.schema";

// floot:external — la llama la página de Cloudflare (js/mesa.js), no esta app
export const flootPreflight = true;

// Pagar con tarjeta desde el celular necesita una cuenta con una empresa de cobros. Todavía no hay
const EN_LINEA = false;

export async function handle(request: Request) {
  return paraLaPagina(request, async () => {
    const { mesa: numero, ...resto } = Object.fromEntries(new URL(request.url).searchParams);
    const consulta = mesaSchema.safeParse({ ...resto, mesa: Number(numero) }); // en una dirección todo es texto
    if (!consulta.success) return responder({ error: "invalido" }, 400);

    const { sucursal, mesa } = consulta.data;
    if (!(await buscarMesa(consulta.data))) return responder({ error: "mesa" }, 403);

    const [tablero, banco] = await Promise.all([leerTablero(sucursal, mesa), leerBanco()]);
    return responder(cuentaDelCliente(tablero, mesa, { banco, enLinea: EN_LINEA }) satisfies OutputType);
  });
}
