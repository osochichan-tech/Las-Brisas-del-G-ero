import superjson from "superjson";
import { avisarPantallas, guardarAccion } from "../../helpers/mesas";
import { puede } from "../../helpers/puestos";
import { requirePersonal } from "../../helpers/requirePersonal";
import { schema, type OutputType } from "./tablero_POST.schema";

const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), { status, headers: { "Content-Type": "application/json" } });

// Lo que tocan el mesero, la cocina y la barra: confirmar, "Ya está", "Ya la entregué", cobrar...
export async function handle(request: Request) {
  const { quien, response } = await requirePersonal(request);
  if (response) return response;

  const cuerpo = schema.safeParse(superjson.parse(await request.text()));
  if (!cuerpo.success) return json({ error: "Datos inválidos" }, 400);
  const { sucursal, accion } = cuerpo.data;
  if (!puede(quien, sucursal, accion)) return json({ error: "Este aparato no puede hacer eso" }, 403);

  try {
    await guardarAccion(sucursal, accion);
    return json((await avisarPantallas(sucursal)) satisfies OutputType);
  } catch (error) {
    console.error("tablero POST:", error);
    return json({ error: "No se pudo guardar" }, 500);
  }
}
