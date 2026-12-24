import superjson from "superjson";
import { z } from "zod";
import { sucursalSchema } from "../../helpers/comanda";

export const schema = z.union([
  z.object({ sucursal: sucursalSchema, puesto: z.enum(["mesero", "cocina", "barra"]), nombre: z.string().trim().min(1).max(40) }), // uno más
  z.object({ sucursal: sucursalSchema, quitar: z.number().int() }),
]);
// minutos: cuánto dura. No dice a qué hora vence porque el reloj de quien lo pide puede ir mal
export type Pase = { id: number; codigo: string; minutos: number };
export type OutputType = { pase: Pase | null }; // null: era para quitar uno

export async function postAparatos(body: z.infer<typeof schema>, init?: RequestInit): Promise<OutputType> {
  const result = await fetch(`/_api/admin/aparatos`, {
    method: "POST",
    body: superjson.stringify(body),
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const data = superjson.parse<OutputType | { error: string }>(await result.text());
  if ("error" in data) throw new Error(data.error);
  return data;
}
