import superjson from "superjson";
import { z } from "zod";
import type { Aparato } from "../../helpers/puestos";

export const schema = z.object({ pase: z.string().max(40) });
export type OutputType = Aparato;

export async function postVincular(body: z.infer<typeof schema>, init?: RequestInit): Promise<OutputType> {
  const result = await fetch(`/_api/aparato/vincular`, {
    method: "POST",
    body: superjson.stringify(body),
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const data = superjson.parse<OutputType | { error: string }>(await result.text());
  if ("error" in data) throw new Error(data.error);
  return data;
}
