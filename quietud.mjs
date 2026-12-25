// Quien pide «reducir movimiento» no debe ver nada que se deslice, crezca o gire: solo fundidos.
// Con movimiento normal se anota qué se mueve, para comparar.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch(); let mal = 0;

const MARCOS = { teléfono: "/carta/", mesero: "ver=mesas", cocina: "ver=cocina", barra: "ver=barra", dueño: "ver=admin" };

async function abrir(reducedMotion, viewport) {
  const c = await b.newContext({ viewport, hasTouch: true, reducedMotion }); c.setDefaultTimeout(5000); c.setDefaultNavigationTimeout(30_000);
  // Cada cuadro anota qué elementos cambiaron de lugar. Un salto (1 o 2 cuadros) no es movimiento; más de 3 sí
  await c.addInitScript(() => {
    window.movidos = new Map(); const antes = new WeakMap();
    window.nombreDe = (e) => `${e.tagName.toLowerCase()}.${String(e.getAttribute("class") ?? "").split(" ")[0]}${e.dataset?.tipo ? `[${e.dataset.tipo}]` : ""}`;
    const cuadro = () => {
      for (const e of document.querySelectorAll("body *")) {
        const s = getComputedStyle(e); const ya = `${s.transform}|${s.translate}|${s.scale}|${s.rotate}`; const v = antes.get(e);
        if (v !== undefined && v !== ya) window.movidos.set(e, (window.movidos.get(e) ?? 0) + 1);
        antes.set(e, ya);
      }
      requestAnimationFrame(cuadro);
    };
    addEventListener("DOMContentLoaded", () => requestAnimationFrame(cuadro));
  });
  const p = await c.newPage(); await p.goto("http://localhost:8791/index.html");
  const tel = p.frameLocator("#cliente"); const mesero = p.frameLocator("#mesero");
  await tel.locator("[data-carta][data-origen]").waitFor(); await mesero.locator("li[data-tipo]").first().waitFor(); await p.waitForTimeout(900);
  const renglones = [];
  const paso = async (que, hacer) => {
    const marcos = p.frames().slice(1);
    for (const f of marcos) await f.evaluate(() => window.movidos.clear());
    await hacer(); await p.waitForTimeout(800);
    const movidos = (await Promise.all(Object.entries(MARCOS).map(async ([nombre, parte]) => {
      const marco = p.frames().find((f) => decodeURIComponent(f.url()).includes(parte));
      return (await marco.evaluate(() => [...window.movidos].filter(([, cuadros]) => cuadros > 3).map(([e, cuadros]) => `${window.nombreDe(e)} (${cuadros} cuadros)`))).map((m) => `${nombre} ${m}`);
    }))).flat();
    const quieto = reducedMotion === "reduce"; if (quieto && movidos.length) mal++;
    renglones.push(`${quieto ? (movidos.length ? "✗" : "✓") : "·"} ${reducedMotion}, ${que}: ${movidos.slice(0, 6).join(", ") || "nada se mueve"}`);
  };
  return { c, p, tel, mesero, barra: p.frameLocator("#barra"), dueno: p.frameLocator("#dueno"), paso, renglones, ir: async (cual) => { await p.locator(`nav [value="${cual}"]`).tap(); await p.waitForTimeout(300); } };
}

const recorridos = {
  async pedir({ tel, mesero, barra, paso, ir }) {
    const suya = mesero.locator("li[data-tipo]").filter({ hasText: "Mesa 7" });
    await paso("agregar un platillo", () => tel.locator(".renglon").filter({ hasText: "Torre de mariscos" }).locator("[data-agregar-platillo]").first().tap());
    await paso("abrir el pedido", () => tel.locator("[data-barra-pedido]").tap());
    await paso("mandar el pedido", () => tel.getByRole("button", { name: "Enviar a mi mesero" }).tap());
    await paso("mandarlo a la barra", () => suya.getByRole("button", { name: "Mandar a la barra" }).tap());
    await ir("barra");
    await paso("entregar lo de la barra", () => barra.locator("section[data-estacion] li").filter({ hasText: "Mesa 7" }).getByRole("button", { name: "Ya la entregué" }).first().tap());
    await ir("mesero");
    await paso("abrir el menú", () => mesero.getByRole("button", { name: "Menú" }).tap());
    await paso("ir al panel", () => mesero.getByRole("link", { name: "Panel del dueño" }).tap());
  },
  async pagar({ tel, mesero, barra, paso, ir }) {
    const cuenta = tel.locator("[data-dialogo-cuenta]"); const pedido = tel.locator("[data-dialogo-pedido]"); const hoja = mesero.getByRole("dialog");
    await tel.locator(".renglon").filter({ hasText: "Torre de mariscos" }).locator("[data-agregar-platillo]").first().tap();
    await tel.locator("[data-barra-pedido]").tap(); await tel.getByRole("button", { name: "Enviar a mi mesero" }).tap(); await pedido.locator(".comanda [data-sello]").first().waitFor();
    await paso("abrir la cuenta en el teléfono", () => pedido.getByRole("button", { name: "Pedir la cuenta" }).tap());
    await paso("escoger efectivo", () => cuenta.getByRole("button", { name: /En efectivo/ }).tap());
    await paso("pedirla", () => cuenta.getByRole("button", { name: "Pedir la cuenta" }).tap());
    await paso("el mesero abre el cobro", () => mesero.locator("li[data-tipo=llamada]").filter({ hasText: "Mesa 7" }).getByRole("button", { name: "Cobrar" }).tap());
    await paso("pagan entre varios", () => hoja.getByRole("button", { name: "Pagan entre varios" }).tap());
    await paso("paga el primero", () => hoja.getByRole("button", { name: /^Ya pagó/ }).tap());
    await mesero.getByRole("dialog").getByRole("button", { name: "Cerrar" }).tap();
    await ir("barra");
    const cuentas = barra.getByRole("region", { name: "Cuentas" });
    await paso("la barra abre el cobro", () => barra.locator("main li").filter({ hasText: "Mesa 7" }).getByRole("button", { name: /^Cobrar \$/ }).first().tap());
    await paso("y lo termina: el sello en el teléfono", () => barra.getByRole("dialog").getByRole("button", { name: /^Ya pagó/ }).tap());
    await paso("deshacer", () => cuentas.getByRole("button", { name: /^Deshacer el pago/ }).first().tap());
  },
};
const escrito = [];
await Promise.all(["reduce", "no-preference"].flatMap((movimiento) => Object.entries(recorridos).flatMap(([nombre, recorrer], n) => async () => {
  const s = await abrir(movimiento, nombre === "pagar" && movimiento === "reduce" ? { width: 1180, height: 820 } : { width: 1366, height: 900 });
  await recorrer(s).catch((e) => { mal++; s.renglones.push(`✗ ${movimiento}, ${nombre} se detuvo: ${e.message.split("\n").slice(0, 3).join(" ")}`); });
  escrito.push(...s.renglones); await s.c.close();
})).map((f) => f()));
// En el teléfono las hojas suben desde abajo en vez de entrar por un lado: también se revisa ahí
await b.close(); console.log(escrito.sort((a, b) => a.slice(2).localeCompare(b.slice(2))).join("\n")); console.log(mal ? `\n${mal} por corregir` : "\nTodo bien");
