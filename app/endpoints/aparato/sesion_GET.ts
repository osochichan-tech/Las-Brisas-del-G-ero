import superjson from "superjson";
import { aparatoDe, renovarLlave } from "../../helpers/aparatos";
import type { OutputType } from "./sesion_GET.schema";

const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), { status, headers: { "Content-Type": "application/json" } });

// Qué aparato es este. Se pregunta al abrir cualquier pantalla del restaurante.
export async function handle(request: Request) {
  try {
    const aparato = await aparatoDe(request);
    if (!aparato) return json({ aparato: null } satisfies OutputType);
    const { puesto, sucursal } = aparato;
    return renovarLlave(request, json({ aparato: { puesto, sucursal } } satisfies OutputType));
  } catch (error) {
    console.error("aparato/sesion:", error);
    return json({ error: "No se pudo leer" }, 500);
  }
}
