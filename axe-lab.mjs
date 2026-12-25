// Accesibilidad (axe), tamaño de lo que se toca y que nada se salga, en cada pantalla y estado
import { createRequire } from "node:module"; import { readFileSync, existsSync } from "node:fs"; import { aparato, chromium, LAB, sql } from "./aparatos.mjs"; import { accesible, medidas } from "./reglas.mjs";
const r = createRequire(import.meta.url); const buscar = ["axe-core/axe.min.js"]; let ruta; for (const x of buscar) try { ruta = r.resolve(x); } catch {} ruta ??= process.argv[2]; const axe = readFileSync(ruta, "utf8");
const b = await chromium.launch(); let mal = 0;
async function revisar(p, que) {
  await p.waitForTimeout(500); await p.evaluate(axe);
  const v = await p.evaluate(accesible); const m = await p.evaluate(medidas);
  const ok = !v.length && !m.chicos.length && m.seSale <= 0; if (!ok) mal++; console.log(`${ok ? "✓" : "✗"} ${que} — letra mínima ${m.letra}px${m.seSale > 0 ? `, SE SALE ${m.seSale}px` : ""}${m.chicos.length ? `, chicos: ${m.chicos.slice(0, 5).join("; ")}` : ""}${v.length ? "\n    " + v.join("\n    ") : ""}`);
}
const casos = [["tableta parada", 820, 1180], ["tableta acostada", 1180, 820], ["teléfono", 393, 852], ["teléfono chico", 320, 640], ["compu", 1440, 900]];
await Promise.all(casos.map(async ([nombre, w, h]) => {
  const p = await aparato(b, w, h, "/mesas"); p.context().setDefaultTimeout(5000); await p.locator("li[data-tipo]").first().waitFor(); await revisar(p, `/mesas en ${nombre}`);
  await p.locator('li[data-tipo="nueva"]').first().getByRole("button", { name: "Corregir" }).tap(); await p.locator('li[data-tipo="nueva"]').first().evaluate((x) => x.scrollIntoView({ block: "start", behavior: "instant" })); await revisar(p, `/mesas corrigiendo en ${nombre}`); await p.getByRole("button", { name: "Dejar igual" }).tap();
  await p.getByRole("button", { name: "Menú" }).tap(); await revisar(p, `/mesas con el menú en ${nombre}`); await p.keyboard.press("Escape");
  if (w < 768) { await p.locator("nav[aria-label='Qué ver'] button").nth(1).tap(); await revisar(p, `/mesas, plano en ${nombre}`); }
  await p.locator('button[data-aviso="por confirmar"]').first().tap(); await p.waitForTimeout(500); await revisar(p, `/mesas, hoja de una mesa en ${nombre}`); await p.getByRole("dialog").getByRole("button", { name: /^Cobrar \$/ }).tap(); await revisar(p, `/mesas, cobrando en ${nombre}`);
  for (const estacion of ["cocina", "barra"]) { await p.goto(`${LAB}/${estacion}`); await p.locator("ul li").first().waitFor(); await revisar(p, `/${estacion} en ${nombre}`); await p.screenshot({ path: `../vistas/f-${estacion}-${w}.png` }); if (estacion === "barra" && w < 704) { await p.locator("nav[aria-label='Qué ver'] button").nth(1).tap(); await revisar(p, `/barra, por atender en ${nombre}`); await p.screenshot({ path: `../vistas/f-barra-atender-${w}.png` }); } }
  await p.goto(`${LAB}/admin`); for (const s of ["Pedidos", "Reservaciones", "Reseñas", "Caja", "Carta", "Números"]) { await p.locator("nav[aria-label='Secciones del panel']").getByRole("button", { name: s }).tap(); await p.waitForTimeout(500); if (s === "Caja") await p.locator("summary").first().tap(); await revisar(p, `/admin ${s} en ${nombre}`); await p.screenshot({ path: `../vistas/f-admin-${s.slice(0, 4)}-${w}.png` }); }
  await p.goto(`${LAB}/mesas/qr`); await p.locator("svg").first().waitFor(); await revisar(p, `/mesas/qr en ${nombre}`); await p.screenshot({ path: `../vistas/f-qr-${w}.png` });
  await p.goto(`${LAB}/aparatos`); await p.locator("article li").first().waitFor(); await revisar(p, `/aparatos en ${nombre}`); await p.screenshot({ path: `../vistas/f-aparatos-${w}.png`, fullPage: true });
  await p.getByRole("button", { name: /^Quitar/ }).first().tap(); await revisar(p, `/aparatos quitando uno en ${nombre}`); await p.getByRole("button", { name: "Dejarlo" }).tap();
  await p.getByLabel("¿Cómo le dicen a ese aparato?").fill("Teléfono de María Guadalupe Hernández"); await p.getByRole("button", { name: "Sacar el código" }).tap(); await p.getByRole("img", { name: /vincular/ }).waitFor(); await revisar(p, `/aparatos con el boleto en ${nombre}`); await p.screenshot({ path: `../vistas/f-boleto-${w}.png` });
}));
for (const [nombre, w, h] of casos) { const c = await b.newContext({ viewport: { width: w, height: h } }); const p = await c.newPage(); await p.goto(`${LAB}/cocina`); await p.waitForURL("**/login"); await revisar(p, `/login en ${nombre}`); await p.screenshot({ path: `../vistas/f-login-${w}.png` }); await p.getByRole("link", { name: "Vincular este aparato" }).click(); await p.getByLabel("Escribe el código").fill("aaaa aaaa"); await p.getByRole("button", { name: "Vincular" }).click(); await p.getByText("Ese código no sirve").waitFor(); await revisar(p, `/vincular con un código malo en ${nombre}`); await p.screenshot({ path: `../vistas/f-vincular-${w}.png` }); await c.close(); }
await b.close(); await sql.end(); console.log(mal ? `\n${mal} por corregir` : "\nTodo bien");
