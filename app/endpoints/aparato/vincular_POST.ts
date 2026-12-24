import superjson from "superjson";
import { conLlave, vincular } from "../../helpers/aparatos";
import { limpiarPase } from "../../helpers/puestos";
import { schema, type OutputType } from "./vincular_POST.schema";

const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), { status, headers: { "Content-Type": "application/json" } });

// Un aparato nuevo entrega el pase que sacó el dueño y se queda con su llave (página /vincular).
// Es el único endpoint del restaurante que no pide sesión: aquí es donde se consigue.
export async function handle(request: Request) {
  const cuerpo = schema.safeParse(superjson.parse(await request.text()));
  if (!cuerpo.success) return json({ error: "Datos inválidos" }, 400);

  try {
    const vinculado = await vincular(request, limpiarPase(cuerpo.data.pase));
    if (!vinculado) return json({ error: "Ese código no sirve: ya se usó, ya venció o tiene una letra mal." }, 404);
    return conLlave(json(vinculado.aparato satisfies OutputType), vinculado.llave);
  } catch (error) {
    console.error("aparato/vincular:", error);
    return json({ error: "No se pudo vincular. Inténtalo otra vez." }, 500);
  }
}
