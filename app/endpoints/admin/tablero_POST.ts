import superjson from "superjson";
import { avisarCaja } from "../../helpers/caja";
import { avisarPantallas, guardarAccion } from "../../helpers/mesas";
import { puede } from "../../helpers/puestos";
import { requirePersonal } from "../../helpers/requirePersonal";
import { schema, type OutputType } from "./tablero_POST.schema";

const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), { status, headers: { "Content-Type": "application/json" } });

// Lo que tocan el mesero, la cocina y la barra: confirmar, "Ya está", "Ya la entregué", cobrar...
export async function handle(request: Request) {
  const { quien, nombre, response } = await requirePersonal(request);
  if (response) return response;

  const cuerpo = schema.safeParse(superjson.parse(await request.text()));
  if (!cuerpo.success) return json({ error: "Datos inválidos" }, 400);
  const { sucursal, accion } = cuerpo.data;
  if (!puede(quien, sucursal, accion)) return json({ error: "Este aparato no puede hacer eso" }, 403);

  try {
    const porQueNo = await guardarAccion(sucursal, accion, { quien, nombre });
    if (porQueNo) return json({ error: porQueNo }, 409); // se entendió, pero no se puede: reintentar no sirve
    const esDinero = accion.tipo === "pagar" || accion.tipo === "quitarPago";
    const [tablero] = await Promise.all([avisarPantallas(sucursal), esDinero && avisarCaja()]);
    return json(tablero satisfies OutputType);
  } catch (error) {
    console.error("tablero POST:", error);
    return json({ error: "No se pudo guardar" }, 500);
  }
}
