import superjson from "superjson";
import { crearPase, quitarAparato } from "../../helpers/aparatos";
import { requireAdmin } from "../../helpers/requireAdmin";
import { schema, type OutputType } from "./aparatos_POST.schema";

const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), { status, headers: { "Content-Type": "application/json" } });

// Un pase para vincular otro aparato, o quitar uno (página /aparatos)
export async function handle(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;

  const cuerpo = schema.safeParse(superjson.parse(await request.text()));
  if (!cuerpo.success) return json({ error: "Datos inválidos" }, 400);

  try {
    if ("puesto" in cuerpo.data) return json({ pase: await crearPase(cuerpo.data) } satisfies OutputType);
    await quitarAparato(cuerpo.data.sucursal, cuerpo.data.quitar);
    return json({ pase: null } satisfies OutputType);
  } catch (error) {
    console.error("aparatos POST:", error);
    return json({ error: "No se pudo guardar" }, 500);
  }
}
