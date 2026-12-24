import { z } from "zod";

// /_api/asistente — Lo llama la página de Cloudflare (las-brisas-del-g-ero.pages.dev),
// no esta app. Esa página es HTML y JavaScript simple (sin superjson), por eso
// este endpoint habla JSON normal: { mensajes: [{ rol, texto }] } → { respuesta }.
// La revisión real del cuerpo está en helpers/asistenteWeb (limpiarMensajes).
export const schema = z.object({
  mensajes: z
    .array(z.object({ rol: z.enum(["cliente", "asistente"]), texto: z.string().trim().min(1).max(500) }))
    .min(1)
    .max(40),
});

export type InputType = z.infer<typeof schema>;

// error: "muchas-preguntas" (429), "sin-creditos" (503), "sin-respuesta" (502), "invalido" (400), "origen" (403)
export type OutputType = { respuesta: string };

