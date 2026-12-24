// =============================================================================
// cartaSupabase — Lee la carta de Supabase: la misma que ve el cliente en la
// página y que el dueño edita en su panel. Así los precios siempre coinciden.
// Solo servidor.
// =============================================================================
import type { PlatilloCarta } from "./comanda";

// Datos PÚBLICOS: la clave "publishable" está hecha para verse en el navegador;
// las reglas de Supabase (RLS) solo dejan leer la carta.
const SUPABASE_URL = "https://fyvfotjzyuhtqjreghuz.supabase.co";
const SUPABASE_CLAVE_PUBLICA = "sb_publishable_lFCvh25t6BBwaq599JWJuQ_Sp3pc-OB";

/** consulta: como la entiende Supabase, por ejemplo "platillos?select=id,nombre" */
export async function leerCarta<T>(consulta: string): Promise<T[]> {
  const respuesta = await fetch(`${SUPABASE_URL}/rest/v1/${consulta}`, {
    headers: { apikey: SUPABASE_CLAVE_PUBLICA },
    signal: AbortSignal.timeout(5000),
  });
  if (!respuesta.ok) throw new Error(`Supabase: HTTP ${respuesta.status}`);
  return respuesta.json() as Promise<T[]>;
}

/** Solo los platillos que se pidieron, cada uno con su categoría. */
export const platillosPorId = (ids: number[]) =>
  leerCarta<PlatilloCarta>(`platillos?select=id,nombre,detalle,precios,categorias(nombre,tamanos)&id=in.(${ids.join(",")})`);
