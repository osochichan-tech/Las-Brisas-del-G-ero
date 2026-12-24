import { createToken } from "@floot/realtime";
import superjson from "superjson";
import { requirePersonal } from "../../helpers/requirePersonal";
import { trabajaEn } from "../../helpers/puestos";
import { channels } from "../../helpers/realtimeChannels";
import { SUCURSALES, type Sucursal } from "../../helpers/comanda";

// Qué avisos en vivo recibe cada quien. El dueño, todos; un aparato vinculado, nada más
// las mesas de su sucursal. Los clientes no se conectan: nadie ve los pedidos de otros.
const json = (data: unknown, status = 200) =>
  new Response(superjson.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export async function handle(request: Request) {
  const { quien, id: userId, response } = await requirePersonal(request);
  if (response) return response;

  const sucursales = (Object.keys(SUCURSALES) as Sucursal[]).filter((sucursal) => trabajaEn(quien, sucursal));
  const grants = sucursales.map((sucursal) => channels.query(["tablero", sucursal]));
  if (quien === "dueño") {
    grants.push(
      channels.query(["admin-orders"]),
      channels.query(["admin-reservations"]),
      channels.query(["admin-reviews"]),
      channels.query(["admin-caja"]),
      ...sucursales.map((sucursal) => channels.query(["aparatos", sucursal])),
    );
  }

  const result = await createToken({ userId, channels: grants, ttlSeconds: 3600 });
  if (!result.ok) {
    return json({ error: result.error.message }, 500);
  }
  return json({ token: result.token, wssEndpoint: result.wssEndpoint, userId });
}

