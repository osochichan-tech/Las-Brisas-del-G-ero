// La insignia "Made with Floot" (plan gratis) flota encima de todo: debajo de ella no puede quedar nada que se toque.
// Se pone la misma que sale en la app publicada y se revisa cada pantalla, tamaño y posición. node insignia.mjs [carpeta]
import { readFileSync, mkdirSync } from "node:fs"; import { chromium, LAB, porTurnos } from "./aparatos.mjs";
const V = process.argv[2] ?? "../vistas/insignia"; mkdirSync(V, { recursive: true }); const HTML = readFileSync("../insignia.html", "utf8").trim();
let mal = 0; const ver = (bien, que) => { if (!bien) mal++; console.log(`${bien ? "✓" : "✗"} ${que}`); };
const b = await chromium.launch(); const c0 = await b.newContext(); await c0.request.get(`${LAB}/__entrar`); const estado = await c0.storageState(); await c0.close();
const TAMANOS = { telefono: [393, 852], chico: [360, 640], parada: [820, 1180], tableta: [1180, 820], compu: [1440, 900] };
// Todo lo que se toca, puesto al centro de la pantalla (o hasta donde deje la página): ahí no lo puede tapar la insignia
const tapados = () => { const i = document.querySelector("#__Floot-madewithFloot").getBoundingClientRect(); const hoja = document.querySelector("[role=dialog]"); const malos = new Set();
  for (const e of (hoja ?? document).querySelectorAll("a, button, input, select, textarea, [role=button], [role=radio]")) { if (e.closest("#__Floot-madewithFloot") || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    e.scrollIntoView({ block: "center", behavior: "instant" }); const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    if (r.right > i.left - 4 && r.left < i.right + 4 && r.bottom > i.top - 4 && r.top < i.bottom + 4) malos.add((e.getAttribute("aria-label") ?? e.innerText ?? e.tagName).replace(/\s+/g, " ").slice(0, 40)); }
  return [...malos]; };
const casos = Object.entries(TAMANOS).flatMap(([tam, medidas]) => [["mesas", "/mesas"], ["cocina", "/cocina"], ["barra", "/barra"], ["qr", "/mesas/qr"], ["aparatos", "/aparatos"], ["admin", "/admin"], ["login", "/login"], ["vincular", "/vincular"], ["sucursal", "/mesas"]].map(([nombre, ruta]) => ({ tam, medidas, nombre, ruta })));
const uno = porTurnos(8, async ({ tam, medidas: [width, height], nombre, ruta }) => {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: true, isMobile: width < 700, ...(!["login", "vincular"].includes(nombre) && { storageState: estado }) }); c.setDefaultTimeout(8000);
  await c.addInitScript(([html, sucursal]) => { if (sucursal) localStorage.setItem("brisas-sucursal", "cubitos"); addEventListener("DOMContentLoaded", () => document.body.insertAdjacentHTML("beforeend", html)); }, [HTML, nombre !== "sucursal"]);
  const p = await c.newPage(); await p.goto(LAB + ruta); await p.locator("h1").first().waitFor(); await p.waitForTimeout(900); const hallados = new Map(); const revisar = async (donde) => { for (const t of await p.evaluate(tapados)) hallados.set(t, donde); };
  await revisar("en la página"); await p.evaluate(() => scrollTo({ top: 1e6, behavior: "instant" })); await p.screenshot({ path: `${V}/${nombre}-${tam}-abajo.png` }); await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await p.waitForTimeout(150); await p.screenshot({ path: `${V}/${nombre}-${tam}.png` });
  if (nombre === "mesas") { // la hoja de una mesa, con sus botones de cobrar
    if (width < 700) await p.getByRole("button", { name: "Mesas", exact: true }).tap({ timeout: 2500 }).catch(() => { hallados.set("Mesas (pestaña)", "no se pudo tocar"); return p.getByRole("button", { name: "Mesas", exact: true }).dispatchEvent("click"); }); await p.waitForTimeout(300); await p.locator("button[data-aviso]").filter({ hasText: /^(Mesa )?3(?!\d)/ }).first().tap(); await p.waitForTimeout(700); await revisar("con la hoja de la mesa abierta"); await p.screenshot({ path: `${V}/hoja-${tam}.png` });
    await p.getByRole("dialog").getByRole("button", { name: /^Cobrar \$/ }).tap(); await p.getByRole("dialog").getByRole("button", { name: /^Ya pagó/ }).waitFor(); await p.waitForTimeout(400); await revisar("al cobrar"); await p.screenshot({ path: `${V}/cobrar-${tam}.png` }); }
  if (nombre === "barra") { if (width < 700) await p.getByRole("button", { name: /^Por atender/ }).tap(); await p.waitForTimeout(400); await revisar("en lo que hay por atender"); await p.screenshot({ path: `${V}/barra-atender-${tam}.png` }); }
  if (nombre === "admin") { await p.getByRole("button", { name: /^Caja/ }).tap(); await p.getByText(/^Hoy entraron/).waitFor(); await p.waitForTimeout(300); await revisar("en la caja"); await p.evaluate(() => scrollTo({ top: 1e6, behavior: "instant" })); await p.screenshot({ path: `${V}/caja-${tam}.png` }); }
  if (nombre === "cocina") { await p.getByRole("button", { name: "Ya está" }).first().tap(); await p.getByRole("button", { name: "Deshacer" }).waitFor(); await p.waitForTimeout(400); await revisar("con el aviso de abajo"); await p.screenshot({ path: `${V}/aviso-${tam}.png` }); await p.getByRole("button", { name: "Deshacer" }).tap({ timeout: 3000 }).catch(() => hallados.set("Deshacer", "no se pudo tocar")); await p.waitForTimeout(300); }
  ver(!hallados.size, `${nombre}, ${tam}: ${hallados.size ? [...hallados].map(([t, d]) => `«${t}» ${d}`).join("; ") : "nada debajo de la insignia"}`); await c.close();
});
await Promise.all(casos.map((x) => uno(x).catch((e) => ver(false, `${x.nombre}, ${x.tam}: se detuvo (${e.message.split("\n")[0]})`))));
await b.close(); console.log(mal ? `\n${mal} por corregir` : "\nTodo bien"); process.exit(mal ? 1 : 0);
