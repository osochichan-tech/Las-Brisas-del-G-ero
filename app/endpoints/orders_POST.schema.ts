import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  customerName: z.string().trim().min(2, "Escribe tu nombre").max(60),
  phone: z.string().trim().regex(/^[0-9 +()-]{10,18}$/, "Escribe un teléfono de 10 dígitos"),
  branch: z.enum(["cubitos", "plutarco"]),
  mode: z.enum(["recoger", "comer_aqui"]),
  notes: z.string().trim().max(300).default(""),
  items: z
    .array(
      z.object({
        itemId: z.number().int().positive(),
        sizeIndex: z.number().int().min(0).max(5),
        qty: z.number().int().min(1).max(30),
      }),
    )
    .min(1, "El carrito está vacío")
    .max(40),
});

export type InputType = z.infer<typeof schema>;
export type OutputType = { orderId: number; total: number; whatsappText: string };

export const postOrder = async (body: z.input<typeof schema>, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(body);
  const result = await fetch(`/_api/orders`, {
    method: "POST",
    body: superjson.stringify(validated),
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = superjson.parse<OutputType | { error: string }>(await result.text());
  if (!result.ok || "error" in data) throw new Error("error" in data ? data.error : "No se pudo enviar el pedido");
  return data;
};

