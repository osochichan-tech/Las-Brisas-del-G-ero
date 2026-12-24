// =============================================================================
// /_api/mesa/llamada — "Que venga el mesero" y "La cuenta, por favor".
// =============================================================================
import { leer } from "../../helpers/comanda";
import { llamadaSchema } from "../../helpers/cuentaDelCliente";
import { anotarLlamada, avisarPantallas, buscarMesa } from "../../helpers/mesas";
import { paraLaPagina, responder } from "../../helpers/paraLaPagina";
import type { OutputType } from "./llamada_POST.schema";

// floot:external — la llama la página de Cloudflare (js/mesa.js), no esta app
export const flootPreflight = true;

export async function handle(request: Request) {
  return paraLaPagina(request, async () => {
    const llamada = leer(await request.text(), llamadaSchema);
    if (!llamada) return responder({ error: "invalido" }, 400);

    const mesa = await buscarMesa(llamada);
    if (!mesa) return responder({ error: "mesa" }, 403);

    await anotarLlamada(mesa.id, llamada);
    await avisarPantallas(llamada.sucursal);
    return responder({ ok: true } satisfies OutputType);
  });
}
