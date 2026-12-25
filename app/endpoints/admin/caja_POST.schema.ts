import superjson from "superjson";
import { z } from "zod";
import { bancoSchema } from "../../helpers/cobro";

export const schema = z.object({ banco: bancoSchema.nullable() }); // null: quitarlo
export type OutputType = { ok: true };

export async function postCaja(body: z.infer<typeof schema>, init?: RequestInit): Promise<OutputType> {
  const result = await fetch(`/_api/admin/caja`, {
    method: "POST",
    body: superjson.stringify(body),
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const data = superjson.parse<OutputType | { error: string }>(await result.text());
  if ("error" in data) throw new Error(data.error);
  return data;
}
