// node ver.mjs ruta nombre ancho alto [clic...] : captura una pantalla del laboratorio
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const [ruta, nombre, w, h, ...clics] = process.argv.slice(2);
const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: +w < 1100 });
if (!ruta.includes("elige")) await c.addInitScript(() => localStorage.setItem("brisas-sucursal", localStorage.getItem("brisas-sucursal") ?? "cubitos"));
const p = await c.newPage(); p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log("consola:", m.text().slice(0, 300))); p.on("pageerror", (e) => console.log("ERROR", e.stack?.slice(0, 600)));
await p.goto("http://localhost:8790/__entrar"); await p.goto("http://localhost:8790" + ruta); await p.waitForTimeout(900);
for (const s of clics) { await p.locator(s).first().click(); await p.waitForTimeout(700); }
await p.screenshot({ path: `../vistas/${nombre}.png` }); await b.close();
