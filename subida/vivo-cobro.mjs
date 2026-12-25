// El cobro ya publicado, revisado como lo usan todos: los que no deben entrar, y el teléfono de una mesa.
//   node vivo-cobro.mjs <dirección de la página> [pedir]
// Con "pedir" manda un pedido de verdad en la mesa 4 de Cubitos y pide la cuenta: después hay que borrar esos dos renglones.
// En el laboratorio:  ENSAYO=1 node vivo-cobro.mjs http://localhost:8765 pedir
import { mkdirSync, readFileSync } from "node:fs"; import { createRequire } from "node:module"; import superjson from "../local/node_modules/superjson/dist/index.js";
const { chromium } = createRequire(import.meta.url)("playwright");
const PAGINA = process.argv[2]; const PEDIR = process.argv.includes("pedir"); const ENSAYO = Boolean(process.env.ENSAYO); if (PEDIR && !ENSAYO) { console.log("Con pedir solo en el laboratorio: en el restaurante real no se mandan pedidos de prueba."); process.exit(2); }
const lab = ENSAYO && (await import("../local/aparatos.mjs"));
const APP = ENSAYO ? lab.LAB : "https://las-brisas-del-guero.floot.app";
const MESA = 4, codigo = ENSAYO ? await lab.codigoDe(MESA) : JSON.parse(readFileSync(new URL("../privado/mesas-reales.json", import.meta.url), "utf8")).cubitos[MESA - 1];
const V = new URL(`../vistas/${ENSAYO ? "ensayo" : "vivo-cobro"}`, import.meta.url).pathname; mkdirSync(V, { recursive: true });
let mal = 0; const ver = (bien, que, extra = "") => { if (!bien) mal++; console.log(`${bien ? "✓" : "✗"} ${que}${bien ? "" : "  → " + String(typeof extra === "string" ? extra : JSON.stringify(extra)).replace(/\s+/g, " ").slice(0, 500)}`); };
const texto = async (l) => (await l.innerText()).replace(/\s+/g, " ").trim();
const b = await chromium.launch(ENSAYO ? {} : { proxy: { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } });

console.log("1. Sin permiso no se entra");
const n = await b.newContext();
const pide = async (metodo, ruta, cuerpo, encabezados = {}) => { const r = await n.request.fetch(`${APP}/_api/${ruta}`, { method: metodo, headers: { "Content-Type": "application/json", ...encabezados }, ...(cuerpo !== undefined && { data: cuerpo }) }); return { s: r.status(), t: await r.text(), h: r.headers() }; };
const sj = (x) => superjson.stringify(x); const cobrar = { tipo: "pagar", id: crypto.randomUUID(), mesa: MESA, metodo: "efectivo", monto: 1 };
const desde = (origen) => ({ Origin: origen }); const BUENO = ENSAYO ? "http://localhost:8765" : "https://las-brisas-del-g-ero.pages.dev";
const consulta = (c) => `mesa/cuenta?sucursal=cubitos&mesa=${MESA}&codigo=${c}`;
for (const [que, s, ...x] of [
  ["leer la caja", 401, "GET", "admin/caja"],
  ["cambiar la cuenta de banco", 401, "POST", "admin/caja", sj({ tipo: "banco", banco: { banco: "x", clabe: "0".repeat(18), titular: "x" } })],
  ["cobrar", 401, "POST", "admin/tablero", sj({ sucursal: "cubitos", accion: cobrar })],
  ["quitar un pago", 401, "POST", "admin/tablero", sj({ sucursal: "cubitos", accion: { tipo: "quitarPago", id: cobrar.id } })],
  ["ver las mesas", 401, "GET", "admin/tablero?sucursal=cubitos"],
  ["la cuenta de una mesa con un código inventado", 403, "GET", consulta("zzzzzz"), undefined, desde(BUENO)],
  ["la cuenta desde otra página, aunque sepa el código", 403, "GET", consulta(codigo), undefined, desde("https://otra-pagina.com")],
  ["una forma de pago inventada", 400, "POST", "mesa/llamada", JSON.stringify({ sucursal: "cubitos", mesa: MESA, codigo, motivo: "cuenta", como: "fiado" }), desde(BUENO)],
  ...(ENSAYO ? [] : [["la puerta de prueba (mesas)", 404, "POST", "__dev/mesas", sj({ sucursal: "cubitos" })], ["la puerta de prueba (puente)", 404, "POST", "__dev/puente", "{}"]]),
]) { const r = await pide(...x); ver(r.s === s, `${que}: ${s}`, `${r.s} ${r.t}`); }
let r = await pide("GET", consulta(codigo), undefined, desde(BUENO)); let c = JSON.parse(r.t);
ver(r.s === 200 && c.transferencia === null && c.enLinea === false, "la cuenta de la mesa 4 responde, y no ofrece lo que todavía no hay", r.t); console.log("   publicación:", r.h["x-floot-release"]);

console.log(`2. El teléfono, desde ${PAGINA}`);
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); ctx.setDefaultTimeout(15000); if (ENSAYO) await lab.conectarTelefono(ctx);
const tel = await ctx.newPage(); const malos = [];
tel.on("pageerror", (e) => malos.push(e.message)); tel.on("console", (m) => m.type() === "error" && !/cloudflareinsights/.test(m.text() + (m.location().url ?? "")) && malos.push(m.text()));
await tel.goto(`${PAGINA}/carta.html?sucursal=cubitos&mesa=${MESA}&codigo=${codigo}`, { waitUntil: "load", timeout: 60000 }); await tel.waitForSelector("[data-carta][data-origen]"); await tel.waitForTimeout(800);
ver(await tel.locator("[data-dialogo-cuenta]").count() === 1, "es la carta nueva, con la hoja de la cuenta");
if (PEDIR) {
  const agregar = (nombre) => tel.locator(".renglon").filter({ has: tel.getByText(nombre, { exact: true }) }).locator("[data-agregar-platillo]").first().tap();
  await agregar("Empanada de camarón"); await agregar("Torre de mariscos"); await tel.locator("[data-barra-pedido]").tap();
  const ventana = tel.locator("[data-dialogo-pedido]"); await tel.waitForTimeout(600); await ventana.locator("[data-nota]").first().fill("Prueba, no preparar"); await ventana.getByRole("button", { name: "Enviar a mi mesero" }).tap();
  const entro = await ventana.locator(".comanda [data-sello]").first().waitFor().then(() => true, () => false); ver(entro && /\$308/.test(await texto(ventana)), "el pedido entra: $308", await texto(ventana));
  await ventana.getByRole("button", { name: "Cerrar" }).tap(); await tel.waitForTimeout(500);
  await tel.locator("[data-abrir-llamada]").tap(); await tel.locator("[data-motivo=cuenta]").tap();
  const hoja = tel.locator("[data-dialogo-cuenta]"); await hoja.getByText("¿Cómo vas a pagar?").waitFor(); await tel.waitForTimeout(700); await tel.screenshot({ path: `${V}/1-escoger.png` });
  const formas = await hoja.locator("[data-como]:visible").evaluateAll((x) => x.map((e) => e.dataset.como)); ver(/\$308/.test(await texto(hoja)) && formas.join() === "efectivo,terminal", `dice $308 y ofrece: ${formas.join(" y ")}`, `${formas} ${await texto(hoja)}`);
  await hoja.locator("[data-como=efectivo]").tap(); await hoja.getByText("$500", { exact: true }).tap(); await tel.waitForTimeout(500); await tel.screenshot({ path: `${V}/2-efectivo.png` });
  await hoja.getByRole("button", { name: "Pedir la cuenta" }).tap(); const aviso = await hoja.getByText("Ya pedimos tu cuenta").waitFor().then(() => true, () => false); await tel.waitForTimeout(500); await tel.screenshot({ path: `${V}/3-pedida.png` }); ver(aviso && /\$192/.test(await texto(hoja)), `le dice: «${await texto(hoja.locator("[data-que-sigue]"))}»`, await texto(hoja));
  r = await pide("GET", consulta(codigo), undefined, desde(BUENO)); c = JSON.parse(r.t); ver(c.falta === 308 && c.pedida?.como === "efectivo" && c.pedida?.con === 500, "y el restaurante ya sabe: en efectivo, con $500", r.t);
}
ver(!malos.length, "sin errores en la página", malos.join(" | ")); await b.close(); if (ENSAYO) await lab.sql.end(); console.log(mal ? `\n${mal} mal` : "\nTodo bien"); process.exit(mal ? 1 : 0);
