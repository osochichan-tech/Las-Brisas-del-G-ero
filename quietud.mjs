// Quien pide «reducir movimiento» no debe ver nada que se deslice, crezca o gire: solo fundidos.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch(); let mal = 0;
for (const reducedMotion of ["reduce", "no-preference"]) {
  const c = await b.newContext({ viewport: { width: 1366, height: 900 }, hasTouch: true, reducedMotion }); c.setDefaultTimeout(5000);
  // Cada cuadro anota qué elementos cambiaron de lugar. Un salto (1 o 2 cuadros) no es movimiento; más de 3 sí
  await c.addInitScript(() => {
    window.movidos = new Map(); const antes = new WeakMap();
    const nombre = (e) => `${e.tagName.toLowerCase()}.${String(e.getAttribute("class") ?? "").split(" ")[0]}${e.dataset?.tipo ? `[${e.dataset.tipo}]` : ""}`;
    window.nombreDe = nombre;
    const cuadro = () => { for (const e of document.querySelectorAll("body *")) { const s = getComputedStyle(e); const ya = `${s.transform}|${s.translate}|${s.scale}|${s.rotate}`; const v = antes.get(e); if (v !== undefined && v !== ya) window.movidos.set(e, (window.movidos.get(e) ?? 0) + 1); antes.set(e, ya); } requestAnimationFrame(cuadro); };
    addEventListener("DOMContentLoaded", () => requestAnimationFrame(cuadro));
  });
  const p = await c.newPage(); await p.goto("http://localhost:8791/index.html"); const tel = p.frameLocator("#cliente"); const mesero = p.frameLocator("#mesero"); const marco = (que) => p.frames().find((f) => f.url().includes(que));
  await tel.locator("[data-carta][data-origen]").waitFor(); await mesero.locator("li[data-tipo]").first().waitFor(); await p.waitForTimeout(900);
  const paso = async (que, hacer) => { for (const f of p.frames().slice(1)) await f.evaluate(() => window.movidos.clear()); await hacer(); await p.waitForTimeout(900); const movidos = (await Promise.all([["teléfono", "carta.html"], ["mesero", "ver=mesas"], ["cocina", "ver=cocina"], ["barra", "ver=barra"]].map(async ([n, u]) => (await marco(u).evaluate(() => [...window.movidos].filter(([, cuadros]) => cuadros > 3).map(([e, cuadros]) => `${window.nombreDe(e)} (${cuadros} cuadros)`))).map((m) => `${n} ${m}`)))).flat(); const quieto = reducedMotion === "reduce"; if (quieto && movidos.length) mal++; console.log(`${quieto ? (movidos.length ? "✗" : "✓") : "·"} ${reducedMotion} · ${que}: ${movidos.join(", ") || "nada se mueve"}`); };
  const agregar = (n) => tel.locator(".renglon").filter({ hasText: n }).locator("[data-agregar-platillo]").first();
  await paso("agregar un platillo", () => agregar("Torre de mariscos").tap());
  await paso("abrir el pedido", () => tel.locator("[data-barra-pedido]").tap());
  await paso("mandar el pedido", () => tel.getByRole("button", { name: "Enviar a mi mesero" }).tap());
  const suya = mesero.locator("li[data-tipo]").filter({ hasText: "Mesa 7" });
  await paso("mandarlo a la barra", () => suya.getByRole("button", { name: "Mandar a la barra" }).tap());
  await paso("abrir la cuenta", () => mesero.locator("button[data-aviso]").filter({ hasText: /^(Mesa )?2(?!\d)/ }).first().tap());
  await paso("cobrar", () => mesero.getByRole("dialog").getByRole("button", { name: /Cobrar|pagó/i }).first().tap());
  await paso("deshacer", () => mesero.getByRole("button", { name: "Deshacer" }).last().tap());
  await p.locator('nav [value="barra"]').tap(); await p.waitForTimeout(300);
  await paso("terminar en la barra", () => p.frameLocator("#barra").locator("ul > li").filter({ hasText: "Mesa 7" }).getByRole("button").first().tap());
  await p.locator('nav [value="mesero"]').tap(); await p.waitForTimeout(300);
  await paso("abrir el menú", () => mesero.getByRole("button", { name: "Menú" }).tap());
  await paso("ir al panel", () => mesero.getByRole("link", { name: "Panel del dueño" }).tap());
  await c.close();
}
await b.close(); console.log(mal ? `\n${mal} por corregir` : "\nTodo bien");
