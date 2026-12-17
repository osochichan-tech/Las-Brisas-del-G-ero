/* ==========================================================================
   manejador.ts — Lógica del asistente de la página (Edge Function)
   --------------------------------------------------------------------------
   El navegador manda la plática; aquí la revisamos, le agregamos la carta
   y las reglas del restaurante, y se la pasamos a Google Gemini.

   ¿Por qué no llamar a Gemini directo desde la página?
   Porque la llamada necesita una CLAVE. Todo lo que está en el navegador lo
   puede ver cualquiera (F12). La clave vive solo aquí, en el servidor de
   Supabase, como "secreto" (GEMINI_API_KEY), y nunca se sube a GitHub.

   Este archivo no usa nada exclusivo de Deno (el motor de las Edge
   Functions): todo lo que necesita se lo pasan en `opciones`. Así lo
   podemos probar con Node (pruebas/asistente-funcion.mjs) usando un
   "fetch" falso, sin gastar llamadas reales.
   ========================================================================== */

// ---------- Tipos (solo documentan; Node y Deno los ignoran al correr) ----------

export type Platillo = { nombre: string; detalle?: string; precios: number[] };
export type Categoria = {
  id: string; grupo: string; nombre: string;
  tamanos?: string[]; nota?: string; platillos: Platillo[];
};
export type Carta = { grupos: { id: string; nombre: string }[]; categorias: Categoria[] };

export type Mensaje = { rol: "cliente" | "asistente"; texto: string };

export type Opciones = {
  claveGemini: string | undefined;
  modelo: string;
  origenesPermitidos: string[];
  traerCarta: () => Promise<Carta>;
  fetchGemini: typeof fetch;
  ahora: () => number;
};


// ---------- Reglas ----------

const MAX_MENSAJES = 10;          // solo mandamos lo más reciente de la plática
const MAX_LETRAS = 500;           // por mensaje
const MAX_PREGUNTAS = 8;          // por persona…
const VENTANA_MS = 60_000;        // …en un minuto
const MAX_PALABRAS_RESPUESTA = 400; // tokens: ~300 palabras, respuestas cortas

const GEMINI = "https://generativelanguage.googleapis.com/v1beta/models";

// Texto exacto que pidió el dueño; no se parafrasea.
const TEXTO_ENVIO =
  "Sin costo dentro de la misma colonia. Para otras zonas, el costo depende de la distancia; " +
  "te lo confirmamos por WhatsApp junto con el total de tu pedido.";


// ---------- Revisar lo que manda el navegador ----------

type Revision = { ok: true; mensajes: Mensaje[] } | { ok: false };

/** Acepta solo { mensajes: [{rol, texto}] } con textos cortos y el último del cliente. */
export function limpiarMensajes(cuerpo: unknown): Revision {
  const lista = (cuerpo as { mensajes?: unknown } | null)?.mensajes;
  if (!Array.isArray(lista) || lista.length === 0) return { ok: false };

  const mensajes: Mensaje[] = [];
  for (const m of lista) {
    const rol = m?.rol;
    const texto = typeof m?.texto === "string" ? m.texto.trim() : "";
    // Solo dos roles. Si alguien manda "sistema" a mano, lo rechazamos:
    // las instrucciones las ponemos nosotros, nunca el navegador.
    if (rol !== "cliente" && rol !== "asistente") return { ok: false };
    if (!texto || texto.length > MAX_LETRAS) return { ok: false };
    mensajes.push({ rol, texto });
  }
  if (mensajes.at(-1)!.rol !== "cliente") return { ok: false };

  // Los últimos 10, y que empiecen con el cliente (Gemini lo prefiere así)
  let recientes = mensajes.slice(-MAX_MENSAJES);
  while (recientes[0].rol !== "cliente") recientes = recientes.slice(1);
  return { ok: true, mensajes: recientes };
}


// ---------- La carta como texto ----------

/** Convierte la carta en renglones cortos que el modelo pueda leer. */
export function resumirCarta(carta: Carta): string {
  const renglones: string[] = [];
  for (const c of carta.categorias) {
    renglones.push(`\n## ${c.nombre}${c.nota ? ` (${c.nota})` : ""}`);
    for (const p of c.platillos) {
      const nombre = p.detalle ? `${p.nombre} (${p.detalle})` : p.nombre;
      const precios = p.precios.length > 1 && c.tamanos
        ? p.precios.map((precio, i) => `${c.tamanos![i]} $${precio}`).join(", ")
        : `$${p.precios[0]}`;
      renglones.push(`- ${nombre}: ${precios}`);
    }
  }
  return renglones.join("\n");
}


// ---------- Instrucciones del asistente ----------

function instrucciones(cartaTexto: string | null): string {
  return `Eres el asistente de la página web de Las Brisas del Güero, una marisquería con dos sucursales: Cubitos y Plutarco.

Cómo respondes:
- En español de México, amable y breve (2 a 4 frases). Tuteas.
- Solo hablas del restaurante: carta, precios, horarios, sucursales, pedidos, envío, buffet y pagos. Si te preguntan otra cosa, di con amabilidad que solo puedes ayudar con eso.
- Usa SOLO los datos de abajo. Si algo no está (ingredientes exactos, alergias, picor, si hay de un platillo hoy, direcciones), no lo inventes: di que lo confirmen por WhatsApp al 771 221 1301, donde enseguida los atienden.
- No pidas ni guardes datos personales (nombre, dirección, teléfono). Para pedir, explica que agreguen platillos con el botón "+" de la carta y envíen el pedido por WhatsApp desde "Ver mi pedido"; ahí en un momento los atienden.
- No prometas descuentos, apartados ni tiempos de entrega.
- Escribe texto simple, sin formato Markdown ni asteriscos.

Datos del restaurante:
- Horario de las dos sucursales: todos los días, 9:00 am a 7:00 pm.
- Teléfono y WhatsApp: 771 221 1301.
- Pago: efectivo y tarjeta.
- Envío a domicilio: ${TEXTO_ENVIO}
- Cómo llegar: en la sección "Dónde estamos" de la página de inicio hay un botón de Google Maps para cada sucursal.
- Buffet: $295 por persona (adultos; el precio para niños se confirma por WhatsApp). Viernes, sábado y domingo de 12:00 a 7:00 pm. Incluye agua y postre. Informes por WhatsApp.
- Banquetes y eventos: se cotizan por WhatsApp.

${cartaTexto ? `Carta con precios actuales (pesos mexicanos):${cartaTexto}` : "La carta no está disponible en este momento: para precios, invita a ver la página Carta o a escribir por WhatsApp."}`;
}


// ---------- Leer la respuesta de Gemini ----------

/** Saca el texto de la respuesta, o null si Gemini no contestó nada útil. */
export function leerRespuesta(json: unknown): string | null {
  const partes = (json as { candidates?: { content?: { parts?: { text?: string }[] } }[] })
    ?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(partes)) return null;
  const texto = partes.map((p) => p.text ?? "").join("").trim();
  return texto || null;
}


// ---------- Límite de preguntas por persona ----------

// Guardamos en memoria cuántas preguntas hizo cada dirección IP en el último
// minuto. Es un freno sencillo para que nadie gaste todo el cupo gratis de
// Gemini. (Si Supabase abre otra copia de la función, esa empieza en cero:
// no es perfecto, pero sí suficiente para una página pequeña.)
function crearLimitador(ahora: () => number) {
  const visitas = new Map<string, number[]>();
  return (quien: string): boolean => {
    const t = ahora();
    const recientes = (visitas.get(quien) ?? []).filter((v) => t - v < VENTANA_MS);
    if (recientes.length >= MAX_PREGUNTAS) {
      visitas.set(quien, recientes);
      return false;
    }
    recientes.push(t);
    visitas.set(quien, recientes);
    return true;
  };
}


// ---------- El manejador ----------

export function crearManejador(opciones: Opciones) {
  const puedePreguntar = crearLimitador(opciones.ahora);

  return async function manejar(peticion: Request): Promise<Response> {
    const origen = peticion.headers.get("origin") ?? "";
    const permitido = opciones.origenesPermitidos.includes(origen);

    // CORS: el navegador solo deja leer la respuesta si el servidor dice
    // que esa página tiene permiso. Así otras páginas no usan nuestro cupo
    // desde el navegador de sus visitantes.
    const cors: Record<string, string> = permitido
      ? {
          "access-control-allow-origin": origen,
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "content-type",
          vary: "origin",
        }
      : {};
    const responder = (estado: number, datos?: object) =>
      new Response(datos ? JSON.stringify(datos) : null, {
        status: estado,
        headers: { ...cors, ...(datos ? { "content-type": "application/json" } : {}) },
      });

    if (peticion.method === "OPTIONS") return responder(permitido ? 204 : 403);
    if (peticion.method !== "POST") return responder(405, { error: "metodo" });
    if (!permitido) return responder(403, { error: "origen" });
    if (!opciones.claveGemini) return responder(503, { error: "sin-configurar" });

    let cuerpo: unknown;
    try {
      cuerpo = await peticion.json();
    } catch {
      return responder(400, { error: "mensaje" });
    }
    const revision = limpiarMensajes(cuerpo);
    if (!revision.ok) return responder(400, { error: "mensaje" });

    // La primera IP de x-forwarded-for es la de la persona
    const quien = peticion.headers.get("x-forwarded-for")?.split(",")[0].trim() || "desconocido";
    if (!puedePreguntar(quien)) return responder(429, { error: "muchas-preguntas" });

    // Si la carta falla, el asistente igual contesta lo demás
    let cartaTexto: string | null = null;
    try {
      cartaTexto = resumirCarta(await opciones.traerCarta());
    } catch {
      cartaTexto = null;
    }

    let respuesta: Response;
    try {
      respuesta = await opciones.fetchGemini(`${GEMINI}/${opciones.modelo}:generateContent`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          // En el encabezado y no en la URL: las URL suelen quedar en registros
          "x-goog-api-key": opciones.claveGemini,
        },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: instrucciones(cartaTexto) }] },
          contents: revision.mensajes.map((m) => ({
            role: m.rol === "cliente" ? "user" : "model",
            parts: [{ text: m.texto }],
          })),
          generationConfig: { maxOutputTokens: MAX_PALABRAS_RESPUESTA },
        }),
      });
    } catch {
      return responder(502, { error: "sin-respuesta" });
    }

    if (respuesta.status === 429) return responder(503, { error: "ocupado" });
    if (!respuesta.ok) return responder(502, { error: "sin-respuesta" });

    const texto = leerRespuesta(await respuesta.json().catch(() => null));
    if (!texto) return responder(502, { error: "sin-respuesta" });
    return responder(200, { respuesta: texto });
  };
}
