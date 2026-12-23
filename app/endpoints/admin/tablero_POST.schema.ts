import superjson from "superjson";
import { z } from "zod";
import { sucursalSchema } from "../../helpers/comanda";
import { accionSchema, type Tablero } from "../../helpers/tablero";

export const schema = z.object({ sucursal: sucursalSchema, accion: accionSchema });
export type OutputType = Tablero; // como quedó

export async function postTablero(body: z.infer<typeof schema>, init?: RequestInit): Promise<OutputType> {
  const result = await fetch(`/_api/admin/tablero`, {
    method: "POST",
    body: superjson.stringify(body),
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const data = superjson.parse<OutputType | { error: string }>(await result.text());
  if ("error" in data) throw new Error(data.error);
  return data;
}
