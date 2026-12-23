// Retrata todo para revisarlo con ojo crítico. node audita.mjs <carpeta>
import { aparato, chromium, sql } from "./aparatos.mjs"; import { mkdirSync } from "node:fs";
const V = process.argv[2]; mkdirSync(V, { recursive: true }); const b = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
const WEB = "http://localhost:8765/"; const MESA = WEB + "carta.html?sucursal=cubitos&mesa=4&codigo=ma2s3x";
const pagina = async (nombre, w, h, url, antes, larga) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 500, hasTouch: w < 500 }); await c.route("**/*.supabase.co/**", (r) => r.abort()); const p = await c.newPage(); p.setDefaultTimeout(8000); await p.goto(url); await p.waitForTimeout(1800); try { if (antes) await antes(p); } catch (e) { console.log(nombre, e.message.slice(0, 200)); } await p.screenshot({ path: `${V}/${nombre}.png`, fullPage: Boolean(larga) }); await c.close(); };
await Promise.all([
  pagina("carta-1366", 1366, 800, WEB + "carta.html"), pagina("carta-390", 390, 844, WEB + "carta.html"),
  pagina("carta-1366-2", 1366, 800, WEB + "carta.html", async (p) => { await p.mouse.wheel(0, 900); await p.waitForTimeout(900); }),
  pagina("carta-1366-3", 1366, 800, WEB + "carta.html", async (p) => { await p.mouse.wheel(0, 2600); await p.waitForTimeout(900); }),
  pagina("carta-390-2", 390, 844, WEB + "carta.html", async (p) => { await p.evaluate(() => scrollTo(0, 700)); await p.waitForTimeout(900); }),
  pagina("carta-390-3", 390, 844, WEB + "carta.html", async (p) => { await p.evaluate(() => scrollTo(0, 2600)); await p.waitForTimeout(900); }),
  pagina("mesa-390", 390, 844, MESA), 
  pagina("mesa-hoja", 390, 844, MESA, async (p) => { await p.locator(".renglon").filter({ hasText: "Torre de mariscos" }).first().tap(); await p.waitForTimeout(900); }),
  pagina("mesa-hoja2", 390, 844, MESA, async (p) => { await p.locator(".renglon").filter({ hasText: "Mixto de camarón" }).first().tap(); await p.waitForTimeout(900); }),
]);
for (const [n, w, h, ruta] of [["sis-mesas", 1180, 820, "/mesas"], ["sis-cocina", 1180, 820, "/cocina"], ["sis-barra", 1180, 820, "/barra"], ["sis-qr", 1180, 820, "/mesas/qr"], ["sis-panel", 1180, 820, "/admin"], ["sis-mesas-tel", 390, 844, "/mesas"], ["sis-cocina-tel", 390, 844, "/cocina"]]) { const p = await aparato(b, w, h, ruta); await p.waitForTimeout(1500); await p.locator("h1").first().click().catch(() => {}); await p.waitForTimeout(500); await p.screenshot({ path: `${V}/${n}.png` }); if (n === "sis-mesas-tel") { await p.getByRole("button", { name: "Mesas", exact: true }).click(); await p.waitForTimeout(400); await p.screenshot({ path: `${V}/sis-mesas-tel2.png` }); } if (n === "sis-mesas") { await p.locator("button[data-aviso]:not([data-aviso=libre])").first().click(); await p.waitForTimeout(900); await p.screenshot({ path: `${V}/sis-cuenta.png` }); } }
await b.close(); await sql.end();
