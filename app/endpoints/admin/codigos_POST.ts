import superjson from "superjson";
import { avisarPantallas, cambiarCodigo, ponerMesas } from "../../helpers/mesas";
import { requireAdmin } from "../../helpers/requireAdmin";
import { schema, type OutputType } from "./codigos_POST.schema";

const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), { status, headers: { "Content-Type": "application/json" } });

// Cuántas mesas hay y el código de cada una (página /mesas/qr)
export async function handle(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;

  const cuerpo = schema.safeParse(superjson.parse(await request.text()));
  if (!cuerpo.success) return json({ error: "Datos inválidos" }, 400);

  try {
    if ("cuantas" in cuerpo.data) await ponerMesas(cuerpo.data.sucursal, cuerpo.data.cuantas);
    else await cambiarCodigo(cuerpo.data.sucursal, cuerpo.data.numero);
    return json((await avisarPantallas(cuerpo.data.sucursal)) satisfies OutputType);
  } catch (error) {
    console.error("codigos POST:", error);
    return json({ error: "No se pudo guardar" }, 500);
  }
}
