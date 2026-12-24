// Lo que comparten las pruebas: la carta de Supabase (leída una vez) y el puente del teléfono al laboratorio.
import { createRequire } from "node:module"; import { existsSync, readFileSync, writeFileSync } from "node:fs"; import postgres from "postgres";
export const { chromium } = createRequire(import.meta.url)("playwright");
export const LAB = process.env.LAB ?? "http://localhost:8790"; export const CARTA = "http://localhost:8765/carta.html";
export const sql = postgres(process.env.LAB_BASE ?? "postgres://postgres@127.0.0.1:5544/floot");
const guardada = new URL("./carta-supabase.json", import.meta.url); const carta = existsSync(guardada) ? JSON.parse(readFileSync(guardada, "utf8")) : {};
export async function conectarTelefono(ctx, { restauranteCaido = () => false } = {}) {
  await ctx.route("**/*.supabase.co/**", async (r) => {
    const url = r.request().url();
    if (!carta[url]) { const h = r.request().headers(); const x = await fetch(url, { headers: { apikey: h.apikey, ...(h.authorization && { authorization: h.authorization }), ...(h.range && { range: h.range }) } }); carta[url] = await x.text(); writeFileSync(guardada, JSON.stringify(carta)); }
    await r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: carta[url] });
  });
  await ctx.route("https://las-brisas-del-guero.floot.app/_api/**", async (r) => {
    if (restauranteCaido()) return r.abort();
    const p = r.request(); const u = new URL(p.url());
    const x = await fetch(`${LAB}${u.pathname}${u.search}`, { method: p.method(), headers: { origin: "http://localhost:8765", "content-type": p.headers()["content-type"] ?? "text/plain" }, body: p.postData() ?? undefined });
    await r.fulfill({ status: x.status, contentType: "application/json", headers: { "access-control-allow-origin": p.headers().origin ?? "http://localhost:8765" }, body: await x.text() });
  });
}
export const codigoDe = async (mesa, sucursal = "cubitos") => (await sql`select codigo from mesas where sucursal=${sucursal} and numero=${mesa}`)[0].codigo;
export const qr = async (mesa) => `${CARTA}?sucursal=cubitos&mesa=${mesa}&codigo=${await codigoDe(mesa)}`;
/** Aparato del restaurante, ya con sesión y sucursal; cuenta cuántas veces sonó el timbre */
export async function aparato(b, ancho, alto, ruta) {
  const c = await b.newContext({ viewport: { width: ancho, height: alto }, hasTouch: true });
  await c.addInitScript(() => { localStorage.setItem("brisas-sucursal", "cubitos"); window.sonidos = 0; const o = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { window.sonidos++; return o.call(this); }; });
  const p = await c.newPage(); p.errores = []; p.on("pageerror", (e) => p.errores.push(e.message)); p.on("console", (m) => m.type() === "error" && p.errores.push(m.text()));
  await p.goto(`${LAB}/__entrar`); await p.goto(LAB + ruta); return p;
}

/** Para no abrir treinta páginas a la vez: porTurnos(8, f) deja correr ocho y las demás esperan su turno. */
export const porTurnos = (cuantos, f) => { let libres = cuantos; const cola = []; return async (...x) => { if (libres) libres--; else await new Promise((r) => cola.push(r)); try { return await f(...x); } finally { const sigue = cola.shift(); if (sigue) sigue(); else libres++; } }; };
