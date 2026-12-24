// =============================================================================
// SOLO PARA PROBAR (la carpeta __dev no se publica). Hace lo mismo que los
// endpoints de admin/ pero sin iniciar sesión, para probarlos sin crear cuentas.
// =============================================================================
import superjson from "superjson";
import { avisarPantallas, cambiarCodigo, guardarAccion, ponerMesas } from "../../helpers/mesas";

export async function handle(request: Request) {
  const { sucursal, accion, cuantas, numero } = superjson.parse<any>(await request.text());
  if (accion) await guardarAccion(sucursal, accion, { quien: "dueño", nombre: "Prueba" });
  if (cuantas) await ponerMesas(sucursal, cuantas);
  if (numero) await cambiarCodigo(sucursal, numero);
  return new Response(superjson.stringify(await avisarPantallas(sucursal)), { headers: { "Content-Type": "application/json" } });
}
