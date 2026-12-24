// Fotos del cobro en la muestra: mesero, barra y dueño, en tableta y teléfono. Uso: node ver-cobro.mjs [ancho alto carpeta]
import { createRequire } from "node:module"; import { mkdirSync } from "node:fs"; const { chromium } = createRequire(import.meta.url)("playwright");
const [w = 1180, h = 820, carpeta = "cobro"] = process.argv.slice(2); const V = `../vistas/${carpeta}/`; mkdirSync(V, { recursive: true });
const b = await chromium.launch(); const URL_ = "http://localhost:8791/";
const abrir = async (ver) => {
  const c = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: true, deviceScaleFactor: 1.25 }); c.setDefaultTimeout(5000); c.setDefaultNavigationTimeout(25000);
  const p = await c.newPage(); p.on("pageerror", (e) => console.log("ERROR", ver, e.message)); p.on("console", (m) => m.type() === "error" && console.log("CONSOLA", ver, m.text().slice(0, 300)));
  // La página de afuera hace de servidor; se agranda la pantalla que interesa para verla como en su aparato
  await p.goto(URL_ + "index.html"); await p.addStyleTag({ content: `body{display:block!important;padding:0!important}header,nav{display:none!important}.marco{position:fixed;inset:0;border:0!important;border-radius:0!important;visibility:hidden!important;width:auto!important}.${ver}{visibility:visible!important}` });
  p.f = p.frameLocator(`#${ver}`); await p.f.locator("main, h1").first().waitFor(); await p.waitForTimeout(900); p.foto = async (n) => { await p.waitForTimeout(700); await p.screenshot({ path: `${V}${n}.png` }); }; return p;
};
const partes = {
  async mesero() { const p = await abrir("mesero"); await p.foto("mesero-1"); if (+w < 704) await p.f.getByRole("navigation", { name: "Qué ver" }).getByRole("button", { name: /Mesas/ }).tap(), await p.foto("mesero-1b");
    const llama = p.f.locator("li[data-tipo=llamada]").filter({ hasText: "Mesa 2" }).first(); console.log("aviso:", (await llama.innerText().catch(() => "no hay")).replace(/\s+/g, " "));
    await p.f.getByRole("button", { name: /^Mesa 2,/ }).first().tap(); await p.foto("mesero-2"); const hoja = p.f.getByRole("dialog"); console.log("hoja:", (await hoja.innerText()).replace(/\s+/g, " ").slice(0, 700));
    await p.context().close(); },
  async barra() { const p = await abrir("barra"); await p.foto("barra-1"); console.log("barra:", (await p.f.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 900)); await p.context().close(); },
  async dueno() { const p = await abrir("dueno"); await p.foto("dueno-1"); console.log("dueño:", (await p.f.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 900)); await p.screenshot({ path: `${V}dueno-todo.png`, fullPage: true }); await p.context().close(); },
};
await Promise.all(Object.entries(partes).map(([n, f]) => f().catch((e) => console.log("se detuvo", n, e.message.split("\n")[0]))));
await b.close();
