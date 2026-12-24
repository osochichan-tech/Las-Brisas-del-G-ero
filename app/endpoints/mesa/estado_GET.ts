// =============================================================================
// /_api/mesa/estado?folios=…,… — Cómo van los pedidos de un teléfono.
// No pide el código de la mesa: el folio ya es un número imposible de adivinar.
// =============================================================================
import { z } from "zod";
import { paraElTelefono, type LineaComanda } from "../../helpers/comanda";
import { db } from "../../helpers/db";
import { paraLaPagina, responder } from "../../helpers/paraLaPagina";
import type { OutputType } from "./estado_GET.schema";

// floot:external — la llama la página de Cloudflare (js/mesa.js), no esta app
export const flootPreflight = true;

const foliosSchema = z.array(z.uuid()).min(1).max(30);

export async function handle(request: Request) {
  return paraLaPagina(request, async () => {
    const folios = foliosSchema.safeParse(new URL(request.url).searchParams.get("folios")?.split(","));
    if (!folios.success) return responder({ error: "invalido" }, 400);

    const filas = await db.selectFrom("orders").select(["folio", "status", "paidAt", "total", "items"]).where("folio", "in", folios.data).execute();
    return responder({
      pedidos: filas.map((f) => ({ folio: f.folio!, estado: f.status, pagada: f.paidAt !== null, total: f.total, lineas: paraElTelefono(f.items as LineaComanda[]) })),
    } satisfies OutputType);
  });
}
