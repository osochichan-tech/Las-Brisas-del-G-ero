import superjson from "superjson";
import { leerBanco, pagosDeHoy } from "../../helpers/caja";
import { requireAdmin } from "../../helpers/requireAdmin";
import type { OutputType } from "./caja_GET.schema";

const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), { status, headers: { "Content-Type": "application/json" } });

// Lo que entró hoy por las mesas, y a qué cuenta transfieren los clientes. Solo el dueño.
export async function handle(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;

  try {
    const [pagos, banco] = await Promise.all([pagosDeHoy(), leerBanco()]);
    return json({ pagos, banco } satisfies OutputType);
  } catch (error) {
    console.error("caja GET:", error);
    return json({ error: "No se pudo leer la caja" }, 500);
  }
}
