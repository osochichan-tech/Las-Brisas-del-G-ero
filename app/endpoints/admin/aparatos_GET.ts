import superjson from "superjson";
import { leerAparatos } from "../../helpers/aparatos";
import { requireAdmin } from "../../helpers/requireAdmin";
import { schema, type OutputType } from "./aparatos_GET.schema";

const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), { status, headers: { "Content-Type": "application/json" } });

// Los aparatos vinculados de una sucursal (página /aparatos)
export async function handle(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;

  const consulta = schema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!consulta.success) return json({ error: "Consulta no válida" }, 400);

  try {
    return json((await leerAparatos(consulta.data.sucursal)) satisfies OutputType);
  } catch (error) {
    console.error("aparatos GET:", error);
    return json({ error: "No se pudieron leer los aparatos" }, 500);
  }
}
