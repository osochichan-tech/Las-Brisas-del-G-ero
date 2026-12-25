// =============================================================================
// SOLO PARA PROBAR (la carpeta __dev no se publica).
//
// La dirección de PRUEBA de Floot no deja pasar llamadas de otras páginas; la
// publicada sí. Este puente llama a los endpoints de la página como si vinieran
// de Cloudflare, para poder revisarlos antes de publicar.
// =============================================================================
import { handle as asistente } from "../asistente_POST";
import { handle as cuenta } from "../mesa/cuenta_GET";
import { handle as estado } from "../mesa/estado_GET";
import { handle as llamada } from "../mesa/llamada_POST";
import { handle as pedido } from "../mesa/pedido_POST";

export const flootPreviewPublic = true;

const RUTAS: Record<string, (request: Request) => Promise<Response>> = {
  asistente,
  "mesa/cuenta": cuenta,
  "mesa/estado": estado,
  "mesa/llamada": llamada,
  "mesa/pedido": pedido,
};

export async function handle(request: Request) {
  const { ruta, metodo, origen, cuerpo } = JSON.parse(await request.text());
  const respuesta = await RUTAS[ruta.split("?")[0]](
    new Request(`https://prueba/_api/${ruta}`, { method: metodo, headers: origen ? { Origin: origen } : {}, body: cuerpo }),
  );
  return new Response(
    JSON.stringify({ status: respuesta.status, encabezados: Object.fromEntries(respuesta.headers), cuerpo: await respuesta.text() }),
    { headers: { "Content-Type": "application/json" } },
  );
}
