import superjson from "superjson";
import { avisarCaja, ponerBanco } from "../../helpers/caja";
import { requireAdmin } from "../../helpers/requireAdmin";
import { schema, type OutputType } from "./caja_POST.schema";

const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), { status, headers: { "Content-Type": "application/json" } });

// Cambia la cuenta de banco que ven los clientes. Solo el dueño: si la pudiera cambiar
// cualquier aparato, alguien podría poner la suya y quedarse con las transferencias.
export async function handle(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;

  const cuerpo = schema.safeParse(superjson.parse(await request.text()));
  if (!cuerpo.success) return json({ error: "Datos inválidos" }, 400);

  try {
    await ponerBanco(cuerpo.data.banco);
    await avisarCaja();
    return json({ ok: true } satisfies OutputType);
  } catch (error) {
    console.error("caja POST:", error);
    return json({ error: "No se pudo guardar" }, 500);
  }
}
