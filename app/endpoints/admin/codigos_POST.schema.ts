import superjson from "superjson";
import { z } from "zod";
import { sucursalSchema } from "../../helpers/comanda";
import type { Tablero } from "../../helpers/tablero";

export const MAX_MESAS = 60;

export const schema = z.union([
  z.object({ sucursal: sucursalSchema, cuantas: z.number().int().min(1).max(MAX_MESAS) }),
  z.object({ sucursal: sucursalSchema, numero: z.number().int().min(1).max(MAX_MESAS) }), // código nuevo para esa mesa
]);
export type OutputType = Tablero; // como quedó

export async function postCodigos(body: z.infer<typeof schema>, init?: RequestInit): Promise<OutputType> {
  const result = await fetch(`/_api/admin/codigos`, {
    method: "POST",
    body: superjson.stringify(body),
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const data = superjson.parse<OutputType | { error: string }>(await result.text());
  if ("error" in data) throw new Error(data.error);
  return data;
}
