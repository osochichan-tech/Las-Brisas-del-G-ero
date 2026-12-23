import superjson from "superjson";
import { avisarPantallas, guardarAccion } from "../../helpers/mesas";
import { requireAdmin } from "../../helpers/requireAdmin";
import { schema, type OutputType } from "./tablero_POST.schema";

const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), { status, headers: { "Content-Type": "application/json" } });

// Lo que tocan el mesero, la cocina y la barra: confirmar, "Ya está", "Ya la entregué", cobrar...
export async function handle(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;

  const cuerpo = schema.safeParse(superjson.parse(await request.text()));
  if (!cuerpo.success) return json({ error: "Datos inválidos" }, 400);

  try {
    await guardarAccion(cuerpo.data.sucursal, cuerpo.data.accion);
    return json((await avisarPantallas(cuerpo.data.sucursal)) satisfies OutputType);
  } catch (error) {
    console.error("tablero POST:", error);
    return json({ error: "No se pudo guardar" }, 500);
  }
}
