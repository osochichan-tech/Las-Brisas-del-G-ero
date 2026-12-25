// Fotos de Mesas y Barra para una sola persona, en tableta y en teléfono
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch();
const casos = [["barra", 1180, 820], ["barra", 820, 1180], ["barra", 390, 844], ["barra", 390, 844, "Por atender"], ["barra", 1366, 768], ["mesas", 1180, 820], ["mesas", 390, 844], ["mesas", 820, 1180]];
await Promise.all(casos.map(async ([ruta, w, h, pestana]) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true });
  await c.addInitScript(() => localStorage.setItem("brisas-sucursal", "cubitos"));
  const p = await c.newPage(); p.on("pageerror", (e) => console.log("ERROR", ruta, e.message)); p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(ruta, w, m.text().slice(0, 200)));
  await p.goto("http://localhost:8790/__entrar"); await p.goto("http://localhost:8790/" + ruta); await p.waitForTimeout(1200);
  await p.locator("h1").tap();
  if (pestana) { await p.getByRole("navigation", { name: "Qué ver" }).getByRole("button", { name: pestana }).tap(); await p.waitForTimeout(500); }
  await p.waitForTimeout(400);
  await p.screenshot({ path: `../vistas/uno/${ruta}-${w}${pestana ? "-atender" : ""}.png` });
  if (w === 390) await p.screenshot({ path: `../vistas/uno/${ruta}-${w}${pestana ? "-atender" : ""}-largo.png`, fullPage: true });
}));
await b.close();
