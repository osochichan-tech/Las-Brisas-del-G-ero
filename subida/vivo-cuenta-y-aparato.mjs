// El arreglo del teléfono vinculado que también tiene la cuenta del dueño, visto en la app YA PUBLICADA.
// No toca nada del restaurante: las respuestas del servidor son inventadas dentro de este navegador y ninguna petición a /_api sale de aquí.
// Uso: node vivo-cuenta-y-aparato.mjs      Antes de publicar el arreglo deben fallar los tres primeros.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const APP = "https://las-brisas-del-guero.floot.app"; let mal = 0; const ver = (bien, que) => { if (!bien) mal++; console.log(`${bien ? "✓" : "✗"} ${que}`); };
const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } });
const DUENO = { user: { id: 1, email: "nadie@example.com", displayName: "Prueba", avatarUrl: null, role: "admin" } }, MESERO = { aparato: { puesto: "mesero", sucursal: "plutarco" } }, COCINA = { aparato: { puesto: "cocina", sucursal: "plutarco" } };
const espera = (ms) => new Promise((x) => setTimeout(x, ms));

/** Abre una pantalla con respuestas inventadas: { cuenta: [respuesta, ms], aparato: [respuesta, ms] } y dice dónde quedó. */
async function abrir(ruta, { cuenta, aparato }) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const p = await c.newPage(); let preguntas = 0;
  await p.route("**/_api/**", async (r) => { const u = r.request().url(); preguntas++;
    const [cuerpo, ms] = /auth\/session/.test(u) ? cuenta : /aparato\/sesion/.test(u) ? aparato : [null, 0]; if (cuerpo === "nunca") return;
    await espera(ms); await r.fulfill(cuerpo ? { status: 200, contentType: "application/json", body: JSON.stringify({ json: cuerpo }) } : { status: 401, contentType: "application/json", body: JSON.stringify({ json: { error: "inventado" } }) }).catch(() => {}); });
  await p.goto(APP + ruta, { waitUntil: "domcontentloaded", timeout: 30000 }); const t0 = Date.now(); while (Date.now() - t0 < 9000 && !preguntas) await p.waitForTimeout(50);
  await p.waitForTimeout(2500); const donde = new URL(p.url()).pathname; const dice = (await p.locator("h1").first().innerText({ timeout: 4000 }).catch(() => "")).replace(/\s+/g, " ").trim(); await c.close(); return { donde, dice, preguntas };
}
const casos = [["/admin", "/admin"], ["/aparatos", "/aparatos"], ["/mesas/qr", "/mesas/qr"], ["/mesas", "/mesas"]];
const [salen, cocina] = await Promise.all([Promise.all(casos.map(([ruta]) => abrir(ruta, { cuenta: [DUENO, 1200], aparato: [MESERO, 0] }))), abrir("/cocina", { cuenta: ["nunca", 0], aparato: [COCINA, 0] })]);
casos.forEach(([ruta, debe], i) => ver(salen[i].donde === debe && salen[i].preguntas > 0, `con cuenta y vinculado, ${ruta} se queda en ${salen[i].donde} («${salen[i].dice}»)`));
ver(cocina.donde === "/cocina" && /Cocina/.test(cocina.dice), `la tableta de la cocina abre aunque la pregunta de la cuenta nunca conteste («${cocina.dice}»)`);
await b.close(); console.log(mal ? `\n${mal} mal` : "\nTodo bien"); process.exit(mal ? 1 : 0);
