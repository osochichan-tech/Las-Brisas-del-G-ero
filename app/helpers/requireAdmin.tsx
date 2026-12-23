import superjson from "superjson";
import { getServerUserSession } from "./getServerUserSession";

// Revisa en el SERVIDOR que quien llama sea el dueño (rol admin).
// Devuelve el usuario, o una respuesta 401/403 lista para regresar.
// Esconder botones en el navegador no basta: la seguridad real va aquí.
export async function requireAdmin(request: Request) {
  try {
    const { user } = await getServerUserSession(request);
    if (user.role !== "admin") {
      return {
        user: null,
        response: new Response(superjson.stringify({ error: "Solo el administrador puede hacer esto" }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        }),
      } as const;
    }
    return { user, response: null } as const;
  } catch {
    return {
      user: null,
      response: new Response(superjson.stringify({ error: "Inicia sesión" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    } as const;
  }
}

