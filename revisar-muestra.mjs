// Cada pantalla del cobro, en la muestra: señales de IA, accesibilidad (axe), tamaños y que nada se salga.
// Uso: node revisar-muestra.mjs [ruta de axe.min.js]
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { accesible, medidas, senales } from "./reglas.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const axe = readFileSync(process.argv[2] ?? "../axe/node_modules/axe-core/axe.min.js", "utf8");
const FOTOS = "../vistas/revisar/"; mkdirSync(FOTOS, { recursive: true });
const b = await chromium.launch(); let mal = 0; let vistas = 0; const juntas = new Map();

/** Abre la muestra con un solo marco a toda la pantalla. */
async function abrir(cual, w, h) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true });
  c.setDefaultTimeout(5000); c.setDefaultNavigationTimeout(30_000);
  const p = await c.newPage();
  await p.goto("http://localhost:8791/index.html");
  await p.addStyleTag({ content: `body{display:block!important;padding:0!important}header,nav{display:none!important}.marco{position:fixed;inset:0;border:0!important;border-radius:0!important;visibility:hidden!important;width:auto!important}.${cual}{visibility:visible!important}` });
  const f = p.frameLocator(`#${cual}`);
  await f.locator(cual === "cliente" ? "[data-carta][data-origen]" : "main").first().waitFor();
  await p.waitForTimeout(500);
  const marco = async () => (await p.locator(`#${cual}`).elementHandle()).contentFrame();
  const lugar = `${w}×${h}`;
  return {
    p, f, angosto: w < 704, hoja: f.getByRole("dialog"),
    boton: (name) => f.getByRole("button", { name }).first(),
    cerrar: () => c.close(),
    async ver(que) {
      await p.waitForTimeout(650);
      const m = await marco();
      await m.evaluate(axe);
      const [v, medida, s] = [await m.evaluate(accesible), await m.evaluate(medidas), await m.evaluate(senales)];
      const fallas = [...v, ...s.filter((x) => !/títulos principales/.test(x) && !(que.startsWith("pagina de pago") && /letra de fábrica/.test(x))), ...medida.chicos.map((x) => `chico: ${x}`), ...(medida.seSale > 0 ? [`se sale ${medida.seSale}px`] : []), ...(medida.letra < 14 ? [`letra de ${medida.letra}px`] : [])];
      vistas++; mal += fallas.length;
      for (const falla of fallas) { const clave = `${cual}: ${falla}`; juntas.set(clave, [...(juntas.get(clave) ?? []), `${que} ${lugar}`]); }
      await p.screenshot({ path: `${FOTOS}${cual}-${que.replace(/[^\wáéíóúñ]+/gi, "-")}-${w}.png` });
    },
  };
}

const recorridos = {
  async mesero(w, h) {
    const t = await abrir("mesero", w, h);
    await t.ver("aviso");
    await t.f.locator("li[data-tipo=llamada]").filter({ hasText: "Mesa 2" }).getByRole("button", { name: "Cobrar" }).tap();
    await t.ver("cobrar en efectivo");
    await t.hoja.getByText("Ver lo que pidieron").tap(); await t.ver("lo que pidieron");
    await t.hoja.getByText("Otro", { exact: true }).tap(); await t.hoja.getByRole("textbox").fill("400"); await t.ver("no alcanza");
    await t.hoja.getByRole("button", { name: "Pagan entre varios" }).tap(); await t.ver("entre varios");
    await t.hoja.getByText("Transferencia", { exact: true }).tap();
    await t.hoja.getByRole("button", { name: /^Ya pagó/ }).tap(); await t.ver("uno ya dio");
    await t.hoja.getByRole("button", { name: "Cerrar" }).tap(); await t.p.waitForTimeout(500);
    if (t.angosto) await t.f.getByRole("navigation", { name: "Qué ver" }).getByRole("button", { name: /Mesas/ }).tap();
    await t.ver("plano");
    await t.boton(/^Mesa 2,/).tap(); await t.ver("hoja de la mesa");
    await t.cerrar();
  },
  async barra(w, h) {
    const t = await abrir("barra", w, h);
    if (t.angosto) await t.f.getByRole("navigation", { name: "Qué ver" }).getByRole("button", { name: /Cuentas/ }).tap();
    await t.ver("cuentas");
    await t.f.getByRole("region", { name: "Cuentas" }).getByRole("button", { name: "Cobrar $500" }).tap(); await t.ver("cobrar");
    await t.hoja.getByRole("button", { name: /^Ya pagó/ }).tap(); await t.ver("pagada, con el aviso");
    await t.cerrar();
  },
  async dueno(w, h) {
    const t = await abrir("dueno", w, h);
    await t.ver("caja");
    await t.f.getByText("Ver los 7 pagos").first().tap();
    await t.f.getByRole("button", { name: /^Quitar el pago/ }).first().tap(); await t.ver("caja con un pago quitado");
    await t.boton("Cambiar").tap(); await t.f.getByLabel("CLABE, los 18 números").fill("123"); await t.boton("Guardar").tap(); await t.ver("clabe mal escrita");
    await t.cerrar();
  },
  async cliente(w, h) {
    const t = await abrir("cliente", w, h);
    const cuenta = t.f.locator("[data-dialogo-cuenta]"); const pedido = t.f.locator("[data-dialogo-pedido]");
    await t.f.locator(".renglon").filter({ hasText: "Torre de mariscos" }).locator("[data-agregar-platillo]").first().tap();
    await t.f.locator("[data-barra-pedido]").tap(); await t.p.waitForTimeout(500);
    await pedido.getByRole("button", { name: "Enviar a mi mesero" }).tap(); await pedido.locator(".comanda [data-sello]").first().waitFor();
    await t.ver("tu pedido con el botón de la cuenta");
    await pedido.getByRole("button", { name: "Pedir la cuenta" }).tap(); await t.ver("como vas a pagar");
    await cuenta.getByText("Ver lo que pidieron").tap(); await t.ver("lo que pidieron");
    await cuenta.getByRole("button", { name: /En efectivo/ }).tap(); await t.ver("efectivo");
    await cuenta.getByRole("button", { name: "Pedir la cuenta" }).tap(); await t.ver("ya pedimos tu cuenta");
    await cuenta.getByRole("button", { name: "Pagar de otra forma" }).tap();
    await cuenta.getByRole("button", { name: /Por transferencia/ }).tap(); await t.ver("transferencia");
    await cuenta.getByRole("button", { name: "Copiar la CLABE" }).tap(); await t.ver("clabe copiada");
    await cuenta.getByRole("button", { name: /otra forma|Regresar/i }).first().tap(); await t.p.waitForTimeout(400);
    await cuenta.getByRole("button", { name: /desde aquí/ }).tap(); await t.f.getByText("Aquí ya no estás en la carta").waitFor(); await t.ver("pagina de pago simulada");
    await t.f.getByRole("button", { name: "Rechazaron la tarjeta" }).tap(); await cuenta.getByText(/No pasó el pago/).waitFor(); await t.ver("no paso el pago");
    await cuenta.getByRole("button", { name: /desde aquí/ }).tap(); await t.f.getByRole("button", { name: "El pago pasó" }).tap();
    await cuenta.getByText("Pagada", { exact: true }).waitFor(); await t.ver("pagada");
    await cuenta.getByRole("button", { name: "Cerrar" }).tap(); await t.p.waitForTimeout(400);
    await t.f.locator("[data-barra-pedido], [data-abrir-pedido]").first().tap(); await t.ver("comandas pagadas");
    await t.cerrar();
  },
};
const fila = [];
for (const [w, h] of [[390, 844], [320, 640], [820, 1180], [1180, 820]]) for (const nombre of Object.keys(recorridos)) fila.push([nombre, w, h]);
await Promise.all([0, 1, 2, 3].map(async () => { for (let x = fila.shift(); x; x = fila.shift()) await recorridos[x[0]](x[1], x[2]).catch((e) => { mal++; console.log(`✗ ${x.join(" ")} se detuvo: ${e.message.split("\n").slice(0, 4).join(" ").slice(0, 400)}`); }); }));
await b.close();
for (const [falla, donde] of juntas) console.log(`✗ ${falla}\n      en ${donde.length}: ${donde.slice(0, 4).join("; ")}`);
console.log(`${vistas} vistas. ${mal ? `${mal} por corregir` : "Todo bien"}`);
