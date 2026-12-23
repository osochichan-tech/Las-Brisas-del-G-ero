import superjson from "superjson";
import { leerTablero } from "../../helpers/mesas";
import { requireAdmin } from "../../helpers/requireAdmin";
import { schema, type OutputType } from "./tablero_GET.schema";

const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), { status, headers: { "Content-Type": "application/json" } });

// Las mesas, comandas y llamadas abiertas de una sucursal
export async function handle(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;

  const consulta = schema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!consulta.success) return json({ error: "Consulta no válida" }, 400);

  try {
    return json((await leerTablero(consulta.data.sucursal)) satisfies OutputType);
  } catch (error) {
    console.error("tablero GET:", error);
    return json({ error: "No se pudieron leer las mesas" }, 500);
  }
}
