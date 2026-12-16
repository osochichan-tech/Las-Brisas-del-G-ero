/* ==========================================================================
   panel-red.js — Mandar un cambio a Supabase y explicar qué pasó
   --------------------------------------------------------------------------
   Guardar precios, agregar, editar y borrar platillos tienen los mismos
   problemas posibles (sin internet, tarda mucho, sin permiso...). En vez de
   repetir el manejo en cada uno, todos pasan por enviarCambio().
   ========================================================================== */

const ESPERA_MAXIMA = 10000;   // ms; después cancelamos y avisamos
export const SIN_INTERNET = "No se pudo guardar, revisa tu internet e intenta de nuevo.";

/**
 * @param {(signal: AbortSignal) => PromiseLike<{data, error}>} armarConsulta
 *   recibe la señal para cancelar y regresa la consulta de supabase-js.
 *   La consulta debe terminar en .select(): así sabemos qué filas cambió.
 * @returns {Promise<{ok: true, filas: object[]} | {ok: false, mensaje: string}>}
 */
export async function enviarCambio(armarConsulta) {
  if (!navigator.onLine) return { ok: false, mensaje: SIN_INTERNET };

  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), ESPERA_MAXIMA);

  try {
    const { data, error } = await armarConsulta(control.signal);
    if (error) return { ok: false, mensaje: traducirError(error) };

    // Con RLS, un cambio no permitido NO marca error: simplemente cambia
    // 0 filas. Por eso pedimos las filas de vuelta y las contamos.
    const filas = Array.isArray(data) ? data : data ? [data] : [];
    if (!filas.length) {
      return { ok: false, mensaje: "No se guardó: el platillo ya no existe o tu cuenta no tiene permiso. Recarga la página." };
    }
    return { ok: true, filas };
  } catch (error) {
    return { ok: false, mensaje: traducirError(error) };
  } finally {
    clearTimeout(temporizador);
  }
}

function traducirError(error) {
  if (error.name === "AbortError" || /abort/i.test(error.message)) {
    return "Tardó demasiado en responder. Revisa tu internet e intenta de nuevo.";
  }
  if (/fetch|network/i.test(error.message)) return SIN_INTERNET;
  // P0001 = un "raise exception" de nuestras reglas en la base de datos
  // (ya vienen en español, por ejemplo "Este platillo lleva un solo precio").
  if (error.code === "P0001") return error.message;
  if (error.code === "PGRST301" || error.code === "PGRST303") {
    return "Tu sesión expiró. Vuelve a entrar para guardar.";
  }
  console.error(error);
  return "No se pudo guardar. Intenta de nuevo.";
}
