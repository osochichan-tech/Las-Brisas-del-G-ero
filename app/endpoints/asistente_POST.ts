// =============================================================================
// /_api/asistente — "Pregúntale al Güero" para la página de Cloudflare.
// Los permisos para llamarlo desde otro dominio (CORS) están en paraLaPagina.
// Como un programa puede fingir que es la página, además hay un límite de
// preguntas en la base de datos (helpers/asistenteWeb → contarPregunta).
// =============================================================================
import { flootAi, FlootAiOutOfCreditsError } from "@floot/ai";
import { cartaComoTexto, contarPregunta, instrucciones, limpiarPregunta } from "../helpers/asistenteWeb";
import { paraLaPagina, responder } from "../helpers/paraLaPagina";
import type { OutputType } from "./asistente_POST.schema";

export const flootPreflight = true; // recibir la pregunta previa del navegador (CORS)

export async function handle(request: Request) {
  return paraLaPagina(request, async () => {
    const pregunta = limpiarPregunta(await request.text());
    if (!pregunta) return responder({ error: "invalido" }, 400);

    try {
      if (!(await contarPregunta(request.headers.get("x-floot-client-ip")))) {
        return responder({ error: "muchas-preguntas" }, 429);
      }

      const r = await flootAi.chat({
        model: "gpt-6-luna", // rápido y barato: ideal para preguntas cortas
        instructions: instrucciones(await cartaComoTexto(), pregunta.enMesa),
        reasoning: { effort: "none" },
        max_output_tokens: 400,
        input: pregunta.mensajes.map((m) => ({ role: m.rol === "cliente" ? "user" : "assistant", content: m.texto })),
      } as any);

      const respuesta = ((r as any).output ?? [])
        .filter((o: any) => o.type === "message")
        .flatMap((o: any) => o.content ?? [])
        .filter((c: any) => c.type === "output_text")
        .map((c: any) => c.text)
        .join("\n")
        .trim();

      if (!respuesta) return responder({ error: "sin-respuesta" }, 502);
      return responder({ respuesta } satisfies OutputType);
    } catch (err) {
      if (err instanceof FlootAiOutOfCreditsError) return responder({ error: "sin-creditos" }, 503);
      console.error("asistente: error", err);
      return responder({ error: "sin-respuesta" }, 502);
    }
  });
}
