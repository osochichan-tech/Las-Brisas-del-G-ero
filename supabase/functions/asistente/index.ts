/* ==========================================================================
   index.ts — Punto de entrada de la Edge Function "asistente"
   --------------------------------------------------------------------------
   Solo conecta las piezas reales (la clave, la carta, el reloj) con la
   lógica de manejador.ts, que es la que está probada.

   La clave de Gemini se guarda en Supabase como secreto:
     Panel de Supabase → Edge Functions → Secrets → GEMINI_API_KEY
   Nunca en este archivo ni en GitHub.
   ========================================================================== */

import { crearManejador, type Carta } from "./manejador.ts";

// Supabase pone SUPABASE_URL solo en cada Edge Function. Para leer la carta
// basta la clave PÚBLICA (la misma de js/supabase-config.js): las tablas
// de la carta se pueden leer sin sesión, pero no modificar (RLS).
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const CLAVE_PUBLICA = Deno.env.get("SUPABASE_ANON_KEY") || "sb_publishable_lFCvh25t6BBwaq599JWJuQ_Sp3pc-OB";

// Modelo rápido y barato del nivel gratuito. Se puede cambiar sin tocar el
// código con el secreto GEMINI_MODELO.
const MODELO = Deno.env.get("GEMINI_MODELO") ?? "gemini-3.5-flash-lite";

const ORIGENES = [
  "https://las-brisas-del-g-ero.pages.dev", // la página publicada (Cloudflare)
  "https://osochichan-tech.github.io",       // copia anterior en GitHub Pages
  "http://localhost:8765",               // pruebas en la compu
];

// La carta casi no cambia: la guardamos 5 minutos para no leerla en cada pregunta
const CINCO_MINUTOS = 5 * 60_000;
let cartaGuardada: { carta: Carta; hora: number } | null = null;

async function leerTabla(tabla: string, consulta: string) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${tabla}?${consulta}`, {
    headers: { apikey: CLAVE_PUBLICA },
  });
  if (!r.ok) throw new Error(`${tabla}: HTTP ${r.status}`);
  return r.json();
}

async function traerCarta(): Promise<Carta> {
  if (cartaGuardada && Date.now() - cartaGuardada.hora < CINCO_MINUTOS) return cartaGuardada.carta;

  const [grupos, categorias, platillos] = await Promise.all([
    leerTabla("grupos", "select=id,nombre&order=orden"),
    leerTabla("categorias", "select=id,grupo_id,nombre,tamanos,nota&order=orden"),
    leerTabla("platillos", "select=categoria_id,nombre,detalle,precios&order=categoria_id,orden"),
  ]);
  const carta: Carta = {
    grupos,
    categorias: categorias.map((c: Record<string, unknown>) => ({
      id: c.id, grupo: c.grupo_id, nombre: c.nombre,
      tamanos: c.tamanos ?? undefined, nota: c.nota ?? undefined,
      platillos: platillos.filter((p: Record<string, unknown>) => p.categoria_id === c.id),
    })),
  };
  cartaGuardada = { carta, hora: Date.now() };
  return carta;
}

Deno.serve(crearManejador({
  claveGemini: Deno.env.get("GEMINI_API_KEY"),
  modelo: MODELO,
  origenesPermitidos: ORIGENES,
  traerCarta,
  fetchGemini: fetch,
  ahora: Date.now,
}));
