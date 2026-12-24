// =============================================================================
// /_api/mesa/llamada — "Que venga el mesero" y "La cuenta, por favor".
// =============================================================================
import { sql } from "kysely";
import { z } from "zod";
import { leer, mesaSchema } from "../../helpers/comanda";
import { db } from "../../helpers/db";
import { avisarPantallas, buscarMesa, HOY } from "../../helpers/mesas";
import { paraLaPagina, responder } from "../../helpers/paraLaPagina";
import type { OutputType } from "./llamada_POST.schema";

// floot:external — la llama la página de Cloudflare (js/mesa.js), no esta app
export const flootPreflight = true;

const llamadaSchema = mesaSchema.extend({ motivo: z.enum(["mesero", "cuenta"]) });

export async function handle(request: Request) {
  return paraLaPagina(request, async () => {
    const llamada = leer(await request.text(), llamadaSchema);
    if (!llamada) return responder({ error: "invalido" }, 400);

    const mesa = await buscarMesa(llamada);
    if (!mesa) return responder({ error: "mesa" }, 403);

    // Si esa mesa ya está llamando no se repite. Si se quedó abierta desde ayer, empieza de nuevo.
    await sql`
      INSERT INTO llamadas (mesa_id, motivo) VALUES (${mesa.id}, ${llamada.motivo})
      ON CONFLICT (mesa_id, motivo) WHERE atendida_at IS NULL
      DO UPDATE SET created_at = now() WHERE llamadas.created_at < ${HOY}`.execute(db);

    await avisarPantallas(llamada.sucursal);
    return responder({ ok: true } satisfies OutputType);
  });
}
