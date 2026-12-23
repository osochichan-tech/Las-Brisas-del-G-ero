import superjson from "superjson";
import { invalidateQuery } from "@floot/realtime";
import { db } from "../helpers/db";
import { schema, type OutputType } from "./orders_POST.schema";

const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), { status, headers: { "Content-Type": "application/json" } });

const BRANCH_NAMES = { cubitos: "Cubitos", plutarco: "Plutarco" } as const;
const TAKEOUT_EXTRA = 5; // +$5 por platillo para llevar

export async function handle(request: Request) {
  try {
    const parsed = schema.safeParse(superjson.parse(await request.text()));
    if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
    const input = parsed.data;

    // Los precios se toman de la base de datos, nunca del navegador,
    // así nadie puede mandar un pedido con precios inventados.
    const ids = [...new Set(input.items.map((i) => i.itemId))];
    const rows = await db
      .selectFrom("menuItems")
      .innerJoin("menuCategories", "menuCategories.id", "menuItems.categoryId")
      .select([
        "menuItems.id",
        "menuItems.name",
        "menuItems.prices",
        "menuItems.isAvailable",
        "menuCategories.name as categoryName",
        "menuCategories.sizeLabels",
      ])
      .where("menuItems.id", "in", ids)
      .execute();

    const lines: { itemId: number; name: string; size: string | null; price: number; qty: number }[] = [];
    for (const it of input.items) {
      const row = rows.find((r) => r.id === it.itemId);
      if (!row || !row.isAvailable) return json({ error: "Uno de los platillos ya no está disponible" }, 400);
      const prices = (row.prices as number[]) ?? [];
      const base = prices[it.sizeIndex];
      if (typeof base !== "number") return json({ error: "Tamaño no válido" }, 400);
      const labels = (row.sizeLabels as string[] | null) ?? null;
      const size = labels && labels.length > 1 ? labels[it.sizeIndex] ?? null : null;
      const price = base + (input.mode === "recoger" ? TAKEOUT_EXTRA : 0);
      lines.push({ itemId: row.id, name: `${row.categoryName} · ${row.name}`, size, price, qty: it.qty });
    }
    const total = lines.reduce((s, l) => s + l.price * l.qty, 0);

    const order = await db
      .insertInto("orders")
      .values({
        customerName: input.customerName,
        phone: input.phone,
        branch: input.branch,
        mode: input.mode,
        notes: input.notes,
        items: lines,
        total,
      })
      .returning("id")
      .executeTakeFirstOrThrow();

    // Avisa al panel de administrador (en vivo) que llegó un pedido.
    await invalidateQuery(["admin-orders"]).catch((e) => console.error("realtime", e));

    const whatsappText = [
      `¡Hola! Quiero hacer un pedido (#${order.id}) 🦐`,
      `Nombre: ${input.customerName}`,
      `Sucursal: ${BRANCH_NAMES[input.branch]}`,
      input.mode === "recoger" ? "Para llevar (paso a recoger)" : "Para comer ahí",
      "",
      ...lines.map((l) => `• ${l.qty} × ${l.name}${l.size ? ` (${l.size})` : ""} — $${l.price * l.qty}`),
      "",
      `Total: $${total}`,
      input.notes ? `Notas: ${input.notes}` : "",
    ]
      .filter((x, i, arr) => !(x === "" && arr[i - 1] === ""))
      .join("\n")
      .trim();

    return json({ orderId: order.id, total, whatsappText } satisfies OutputType);
  } catch (error) {
    console.error("order error", error);
    return json({ error: "No se pudo guardar el pedido" }, 500);
  }
}

