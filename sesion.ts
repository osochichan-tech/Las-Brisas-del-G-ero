// La sesión del laboratorio: el dueño de mentiras entra en /__entrar
import superjson from "superjson";
import { db } from "./app/helpers/db";
import { getServerUserSession } from "./app/helpers/getServerUserSession";
import { clearServerSession, setServerSession } from "./app/helpers/getSetServerSession";
import { leerTablero, ponerMesas } from "./app/helpers/mesas";
import { escuchar } from "./dobles/realtime-servidor";
export { db, escuchar, leerTablero, ponerMesas };
export async function entrar() {
  const ahora = new Date(); const id = crypto.randomUUID();
  const u = await db.insertInto("users").values({ email: "prueba@example.com", displayName: "Prueba", role: "admin" }).onConflict((c) => c.column("email").doUpdateSet({ displayName: "Prueba" })).returning("id").executeTakeFirstOrThrow();
  await db.insertInto("sessions").values({ id, userId: u.id, createdAt: ahora, lastAccessed: ahora, expiresAt: new Date(+ahora + 6e8) }).execute();
  const r = new Response("ok"); await setServerSession(r, { id, createdAt: +ahora, lastAccessed: +ahora }); return r;
}
export async function sesion(req: Request) {
  try { const { user, session } = await getServerUserSession(req); const r = new Response(superjson.stringify({ user })); await setServerSession(r, { ...session, lastAccessed: +session.lastAccessed }); return r; }
  catch { return new Response(superjson.stringify({ error: "Not authenticated" }), { status: 401 }); }
}
export async function salir() { const r = new Response("{}"); clearServerSession(r); return r; }

export async function menu() {
  const [cats, items] = await Promise.all([db.selectFrom("menuCategories").selectAll().orderBy("sortOrder").execute(), db.selectFrom("menuItems").selectAll().orderBy("sortOrder").execute()]);
  return new Response(superjson.stringify({ categories: cats.map((c) => ({ ...c, items: items.filter((i) => i.categoryId === c.id) })) }));
}
