import superjson from "superjson";
import { z } from "zod";
import type { Aparato } from "../../helpers/puestos";

export const schema = z.object({});
export type OutputType = { aparato: Aparato | null }; // null: no está vinculado

export async function getAparato(init?: RequestInit): Promise<OutputType> {
  const result = await fetch(`/_api/aparato/sesion`, { method: "GET", ...init });
  const data = superjson.parse<OutputType | { error: string }>(await result.text());
  if ("error" in data) throw new Error(data.error);
  return data;
}
