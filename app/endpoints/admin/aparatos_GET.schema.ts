import superjson from "superjson";
import { z } from "zod";
import type { Vinculado } from "../../helpers/aparatos";
import { sucursalSchema, type Sucursal } from "../../helpers/comanda";

export const schema = z.object({ sucursal: sucursalSchema });
export type OutputType = Vinculado[];

export async function getAparatos(sucursal: Sucursal, init?: RequestInit): Promise<OutputType> {
  const result = await fetch(`/_api/admin/aparatos?sucursal=${sucursal}`, { method: "GET", ...init });
  const data = superjson.parse<OutputType | { error: string }>(await result.text());
  if ("error" in data) throw new Error(data.error);
  return data;
}
