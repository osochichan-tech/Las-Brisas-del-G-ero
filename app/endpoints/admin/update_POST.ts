import superjson from "superjson";
import { invalidateQuery } from "@floot/realtime";
import { db } from "../../helpers/db";
import { requireAdmin } from "../../helpers/requireAdmin";
import { schema, type OutputType } from "./update_POST.schema";

const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), { status, headers: { "Content-Type": "application/json" } });

export async function handle(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;

  const parsed = schema.safeParse(superjson.parse(await request.text()));
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
  const b = parsed.data;

  try {
    switch (b.kind) {
      case "order":
        // Los de las mesas no se mueven aquí: van en Mesas, donde también se cuida que la cuenta cuadre
        await db.updateTable("orders").set({ status: b.status }).where("id", "=", b.id).where("mesaId", "is", null).execute();
        await invalidateQuery(["admin-orders"]).catch(() => {});
        break;
      case "reservation":
        await db.updateTable("reservations").set({ status: b.status }).where("id", "=", b.id).execute();
        await invalidateQuery(["admin-reservations"]).catch(() => {});
        break;
      case "review":
        await db.updateTable("reviews").set({ status: b.status }).where("id", "=", b.id).execute();
        await invalidateQuery(["admin-reviews"]).catch(() => {});
        break;
      case "menuItem": {
        const set: { prices?: number[]; isAvailable?: boolean; isFeatured?: boolean; updatedAt: Date } = { updatedAt: new Date() };
        if (b.prices) set.prices = b.prices;
        if (b.isAvailable !== undefined) set.isAvailable = b.isAvailable;
        if (b.isFeatured !== undefined) set.isFeatured = b.isFeatured;
        await db.updateTable("menuItems").set(set).where("id", "=", b.id).execute();
        break;
      }
    }
    return json({ ok: true } satisfies OutputType);
  } catch (error) {
    console.error("admin update", error);
    return json({ error: "No se pudo guardar" }, 500);
  }
}

