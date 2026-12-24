import superjson from "superjson";
import { getServerUserSession } from "./getServerUserSession";

const rechazo = (status: 401 | 403, error: string) =>
  ({
    user: null,
    response: new Response(superjson.stringify({ error }), { status, headers: { "Content-Type": "application/json" } }),
  }) as const;

/** Cualquier página puede mandar peticiones a esta app, y el navegador les pega la sesión de quien la tenga
 *  abierta. Este dato lo escribe el navegador, no la página: dice si la petición salió de otro sitio. */
export const vieneDeOtroSitio = (request: Request) => request.headers.get("sec-fetch-site") === "cross-site";

// Revisa en el SERVIDOR que quien llama sea el dueño (rol admin).
// Devuelve el usuario, o una respuesta 401/403 lista para regresar.
// Esconder botones en el navegador no basta: la seguridad real va aquí.
export async function requireAdmin(request: Request) {
  if (vieneDeOtroSitio(request)) return rechazo(403, "Esto solo se puede hacer desde la app del restaurante");
  try {
    const { user } = await getServerUserSession(request);
    if (user.role !== "admin") return rechazo(403, "Solo el administrador puede hacer esto");
    return { user, response: null } as const;
  } catch {
    return rechazo(401, "Inicia sesión");
  }
}
