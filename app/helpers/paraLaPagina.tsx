// =============================================================================
// paraLaPagina — Envuelve los endpoints que usa la página de Cloudflare.
//
// Esa página vive en otro dominio (pages.dev), y el navegador solo la deja leer
// nuestras respuestas si se lo permitimos con encabezados "Access-Control-*".
// Eso es CORS. Antes de un POST con JSON manda una pregunta previa (OPTIONS).
// Aquí se contestan las dos cosas, para no repetirlo en cada endpoint.
//
// Ojo: CORS protege de OTRAS páginas web, pero un programa (curl) puede inventar
// el "Origin". Por eso cada endpoint tiene además su propia revisión.
// =============================================================================

// La página publicada, sus vistas previas (<rama>.las-brisas-del-g-ero.pages.dev)
// y la computadora donde se programa.
const ORIGENES = ["https://las-brisas-del-g-ero.pages.dev", "http://localhost:8765"];
const VISTA_PREVIA = /^https:\/\/[a-z0-9-]+\.las-brisas-del-g-ero\.pages\.dev$/;

/** Una respuesta en JSON normal: la página no usa superjson. */
export const responder = (datos: unknown, status = 200) =>
  new Response(JSON.stringify(datos), { status, headers: { "Content-Type": "application/json" } });

export async function paraLaPagina(request: Request, atender: () => Promise<Response>): Promise<Response> {
  const origen = request.headers.get("origin");
  if (!origen || !(ORIGENES.includes(origen) || VISTA_PREVIA.test(origen))) {
    return new Response(JSON.stringify({ error: "origen" }), {
      status: 403,
      headers: { "Content-Type": "application/json", Vary: "Origin" },
    });
  }

  // A la pregunta previa solo se le contesta "sí, puedes". Va con 200 y no con 204
  // porque Floot no acepta respuestas vacías.
  const respuesta = request.method === "OPTIONS" ? new Response("ok") : await atender().catch(fallaNuestra);

  respuesta.headers.set("Access-Control-Allow-Origin", origen);
  respuesta.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  respuesta.headers.set("Access-Control-Allow-Headers", "content-type");
  respuesta.headers.set("Access-Control-Max-Age", "86400");
  respuesta.headers.set("Vary", "Origin");
  return respuesta;
}

function fallaNuestra(error: unknown): Response {
  console.error("paraLaPagina:", error);
  return responder({ error: "servidor" }, 500);
}
