// =============================================================================
// SOLO PARA PROBAR (la carpeta __dev no se publica). Hace lo mismo que los
// endpoints de admin/ pero sin iniciar sesión, para probarlos sin crear cuentas.
// Se borra antes de unir la copia: la vista previa del proyecto principal usa la
// base de datos de verdad, y esto sería una puerta sin llave.
// =============================================================================
import superjson from "superjson";
import { pagosDeHoy, ponerBanco } from "../../helpers/caja";
import { avisarPantallas, cambiarCodigo, guardarAccion, ponerMesas } from "../../helpers/mesas";
import type { OutputType } from "./mesas_POST.schema";

export async function handle(request: Request) {
  const { sucursal, accion, quien = "dueño", cuantas, numero, banco } = superjson.parse<any>(await request.text());
  const porQueNo = accion ? await guardarAccion(sucursal, accion, { quien, nombre: `Prueba: ${quien}` }) : null;
  if (cuantas) await ponerMesas(sucursal, cuantas);
  if (numero) await cambiarCodigo(sucursal, numero);
  if (banco !== undefined) await ponerBanco(banco);
  const [tablero, pagos] = await Promise.all([avisarPantallas(sucursal), pagosDeHoy()]);
  return new Response(superjson.stringify({ porQueNo, tablero, pagos } satisfies OutputType), { headers: { "Content-Type": "application/json" } });
}
