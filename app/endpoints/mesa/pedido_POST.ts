// =============================================================================
// /_api/mesa/pedido — Un pedido desde el teléfono de una mesa (js/mesa.js).
// Se guarda como "nuevo" y espera a que el mesero lo confirme.
// =============================================================================
import { platillosPorId } from "../../helpers/cartaSupabase";
import { armarLineas, leerEnvio, totalDe } from "../../helpers/comanda";
import { db } from "../../helpers/db";
import { avisarPantallas, buscarMesa, comandaConFolio, HOY } from "../../helpers/mesas";
import { paraLaPagina, responder } from "../../helpers/paraLaPagina";

// floot:external — la llama la página de Cloudflare (js/mesa.js), no esta app
export const flootPreflight = true; // recibir la pregunta previa del navegador (CORS)

// En una mesa grande cada quien puede pedir desde su teléfono, pero con esto sin
// confirmar algo anda mal (o es una broma) y es mejor que vaya el mesero.
const MAX_SIN_CONFIRMAR = 8;

export async function handle(request: Request) {
  return paraLaPagina(request, async () => {
    const envio = leerEnvio(await request.text());
    if (!envio) return responder({ error: "invalido" }, 400);

    const mesa = await buscarMesa(envio);
    if (!mesa) return responder({ error: "mesa" }, 403);

    // ¿Ya había llegado? Pasa cuando la red falla justo después de guardarlo y el
    // teléfono insiste con el mismo folio: se le regresa el que ya estaba.
    const repetida = await comandaConFolio(envio.folio);
    if (repetida) {
      await avisarPantallas(envio.sucursal); // por si la primera vez se guardó pero no alcanzó a avisar
      return responder(repetida);
    }

    const lineas = armarLineas(envio.lineas, await platillosPorId(envio.lineas.map((l) => l.id)));
    if (!lineas) return responder({ error: "carta" }, 409);

    const { sinConfirmar } = await db
      .selectFrom("orders")
      .select((eb) => eb.fn.countAll().as("sinConfirmar"))
      .where("mesaId", "=", mesa.id)
      .where("status", "=", "nuevo")
      .where("createdAt", ">=", HOY)
      .executeTakeFirstOrThrow();
    if (Number(sinConfirmar) >= MAX_SIN_CONFIRMAR) return responder({ error: "muchos" }, 429);

    await db
      .insertInto("orders")
      .values({
        mesaId: mesa.id,
        folio: envio.folio,
        branch: envio.sucursal,
        mode: "mesa",
        customerName: `Mesa ${envio.mesa}`,
        phone: "",
        items: lineas,
        total: totalDe(lineas),
      })
      .onConflict((c) => c.column("folio").doNothing()) // dos envíos iguales al mismo tiempo: gana el primero
      .execute();

    await avisarPantallas(envio.sucursal);
    return responder(await comandaConFolio(envio.folio));
  });
}
