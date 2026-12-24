import superjson from "superjson";
import { z } from "zod";
import { sucursalSchema, type Sucursal } from "../../helpers/comanda";
import type { Tablero } from "../../helpers/tablero";

export const schema = z.object({ sucursal: sucursalSchema });
export type OutputType = Tablero;

export async function getTablero(sucursal: Sucursal, init?: RequestInit): Promise<OutputType> {
  const result = await fetch(`/_api/admin/tablero?sucursal=${sucursal}`, { method: "GET", ...init });
  const data = superjson.parse<OutputType | { error: string }>(await result.text());
  if ("error" in data) throw new Error(data.error);
  return data;
}
