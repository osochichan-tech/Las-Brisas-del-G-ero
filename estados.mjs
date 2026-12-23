// Retrata lo que casi nunca se ve: entrar, escoger sucursal, sin permiso, todo vacío. node estados.mjs <carpeta> [celular]
import { chromium, LAB } from "./aparatos.mjs"; import { mkdirSync } from "node:fs";
const V = process.argv[2]; mkdirSync(V, { recursive: true }); const tam = process.argv[3] === "celular" ? [390, 844] : [1180, 820]; const s = process.argv[3] === "celular" ? "-tel" : "";
const b = await chromium.launch(); const abrir = async (url) => { const c = await b.newContext({ viewport: { width: tam[0], height: tam[1] }, hasTouch: true }); const p = await c.newPage(); p.setDefaultTimeout(5000); p.on("pageerror", (e) => console.log(url, e.message)); await p.goto(url); await p.waitForTimeout(1100); return p; };
const lista = await (await abrir(`${LAB}/__muestra?pagina=mesas&n=0`)).evaluate(() => window.muestras);
await Promise.all(lista.filter((m) => !/Sábado|Leyendo|normal|Siete/.test(m.title)).map(async ({ pagina, n, title }) => { const p = await abrir(`${LAB}/__muestra?pagina=${pagina}&n=${n}`); await p.screenshot({ path: `${V}/${title.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\W+/g, "-")}${s}.png` }); await p.context().close(); }));
{ const p = await abrir(`${LAB}/login`); await p.screenshot({ path: `${V}/entrar${s}.png` }); }
{ const p = await abrir(`${LAB}/__muestra?pagina=mesas&n=1`); if (s) await p.getByRole("button", { name: "Mesas", exact: true }).tap(); await p.locator("button[data-aviso]").nth(3).tap(); await p.waitForTimeout(800); await p.screenshot({ path: `${V}/mesa-libre${s}.png` }); }
{ const p = await abrir(`${LAB}/__muestra?pagina=admin&n=0`); for (const t of ["Reservaciones", "Reseñas", "Carta", "Números"]) { await p.getByRole("button", { name: new RegExp("^" + t) }).tap(); await p.waitForTimeout(500); await p.screenshot({ path: `${V}/panel-${t.toLowerCase()}${s}.png` }); } }
await b.close(); process.exit(0);
