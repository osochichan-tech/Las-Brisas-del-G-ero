import { createToken } from "@floot/realtime";
import superjson from "superjson";
import { requireAdmin } from "../../helpers/requireAdmin";
import { channels } from "../../helpers/realtimeChannels";
import { SUCURSALES } from "../../helpers/comanda";

// Solo el administrador recibe avisos en vivo (pedidos, mesas, reservaciones y reseñas nuevas).
// Los clientes no se conectan, así nadie más puede ver los pedidos de otros.
const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export async function handle(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;

  const userId = String(auth.user.id);
  const grants = [
    channels.query(["admin-orders"]),
    channels.query(["admin-reservations"]),
    channels.query(["admin-reviews"]),
    ...Object.keys(SUCURSALES).map((sucursal) => channels.query(["tablero", sucursal])),
  ];

  const result = await createToken({ userId, channels: grants, ttlSeconds: 3600 });
  if (!result.ok) {
    return json({ error: result.error.message }, 500);
  }
  return json({ token: result.token, wssEndpoint: result.wssEndpoint, userId });
}

