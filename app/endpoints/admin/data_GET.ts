import superjson from "superjson";
import { sql } from "kysely";
import { db } from "../../helpers/db";
import { HOY } from "../../helpers/mesas";
import { requireAdmin } from "../../helpers/requireAdmin";
import { schema, type AdminOrder, type OutputType } from "./data_GET.schema";

const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), { status, headers: { "Content-Type": "application/json" } });

export async function handle(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;

  const parsed = schema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return json({ error: "Consulta no válida" }, 400);

  try {
    switch (parsed.data.kind) {
      case "orders": {
        // Los de las mesas tienen su propia pantalla (/mesas)
        const orders = await db.selectFrom("orders").selectAll().where("mesaId", "is", null).orderBy("createdAt", "desc").limit(80).execute();
        return json({ kind: "orders", orders: orders as unknown as AdminOrder[] } satisfies OutputType);
      }
      case "reservations": {
        const reservations = await db
          .selectFrom("reservations")
          .selectAll()
          .where("reservedFor", ">", sql<Date>`now() - interval '2 days'`)
          .orderBy("reservedFor", "asc")
          .limit(100)
          .execute();
        return json({ kind: "reservations", reservations } satisfies OutputType);
      }
      case "reviews": {
        const reviews = await db.selectFrom("reviews").selectAll().orderBy("createdAt", "desc").limit(80).execute();
        return json({ kind: "reviews", reviews } satisfies OutputType);
      }
      case "stats": {
        const since = new Date(Date.now() - 13 * 24 * 3600 * 1000);
        const orders = await db
          .selectFrom("orders")
          .select(["total", "items", "createdAt", "status"])
          .where("createdAt", ">=", sql<Date>`${HOY} - interval '13 days'`) // desde que abrió ese día, no desde esta hora
          .where("status", "!=", "cancelado")
          .limit(5000)
          .execute();
        const fmt = (d: Date) =>
          d.toLocaleDateString("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "short" });
        const days = Array.from({ length: 14 }, (_, i) => {
          const d = new Date(since.getTime() + i * 24 * 3600 * 1000);
          return { day: fmt(d), pedidos: 0, ventas: 0 };
        });
        const dishes = new Map<string, number>();
        for (const o of orders) {
          const day = days.find((d) => d.day === fmt(new Date(o.createdAt)));
          if (day) {
            day.pedidos += 1;
            day.ventas += o.total;
          }
          for (const it of (o.items as AdminOrder["items"]) ?? []) dishes.set(it.name, (dishes.get(it.name) ?? 0) + it.qty);
        }
        const topDishes = [...dishes.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([name, qty]) => ({ name, qty }));
        const [resCount, pending] = await Promise.all([
          db.selectFrom("reservations").select(db.fn.countAll<number>().as("n")).where("reservedFor", ">=", new Date()).executeTakeFirst(),
          db.selectFrom("reviews").select(db.fn.countAll<number>().as("n")).where("status", "=", "pendiente").executeTakeFirst(),
        ]);
        return json({
          kind: "stats",
          stats: {
            days,
            topDishes,
            totals: {
              pedidos: orders.length,
              ventas: orders.reduce((s, o) => s + o.total, 0),
              reservaciones: Number(resCount?.n ?? 0),
              resenasPendientes: Number(pending?.n ?? 0),
            },
          },
        } satisfies OutputType);
      }
    }
  } catch (error) {
    console.error("admin data", error);
    return json({ error: "Error al leer los datos" }, 500);
  }
}

