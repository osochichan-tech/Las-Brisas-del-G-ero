import { z } from "zod";
import superjson from "superjson";

export const schema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("order"),
    id: z.number().int(),
    status: z.enum(["nuevo", "preparando", "listo", "entregado", "cancelado"]),
  }),
  z.object({ kind: z.literal("reservation"), id: z.number().int(), status: z.enum(["pendiente", "confirmada", "cancelada"]) }),
  z.object({ kind: z.literal("review"), id: z.number().int(), status: z.enum(["pendiente", "publicada", "rechazada"]) }),
  z.object({
    kind: z.literal("menuItem"),
    id: z.number().int(),
    prices: z.array(z.number().int().min(0).max(20000)).min(1).max(6).optional(),
    isAvailable: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
  }),
]);

export type OutputType = { ok: true };

export const postAdminUpdate = async (body: z.input<typeof schema>, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(body);
  const result = await fetch(`/_api/admin/update`, {
    method: "POST",
    body: superjson.stringify(validated),
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = superjson.parse<OutputType | { error: string }>(await result.text());
  if (!result.ok || "error" in data) throw new Error("error" in data ? data.error : "No se pudo guardar");
  return data;
};

