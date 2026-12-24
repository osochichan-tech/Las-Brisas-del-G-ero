// Contraste de verdad en las pantallas del restaurante: retrata sin letras y compara cada letra con lo que tiene detrás.
import { chromium, LAB, porTurnos } from "./aparatos.mjs"; import { mkdirSync, writeFileSync } from "node:fs";
const V = "../contraste-lab"; mkdirSync(V, { recursive: true }); const b = await chromium.launch(); const c0 = await b.newContext(); await c0.request.get(`${LAB}/__entrar`); const estado = await c0.storageState();
const trabajos = [];
const medir = porTurnos(8, async (nombre, [w, h], ruta, antes = async () => {}, sucursal = "cubitos") => {
  const c = await b.newContext({ viewport: { width: w, height: h }, storageState: /^.(login|vincular)/.test(ruta) ? undefined : estado, reducedMotion: "reduce", hasTouch: true }); await c.addInitScript((s) => localStorage.setItem("brisas-sucursal", s), sucursal);
  const p = await c.newPage(); p.setDefaultTimeout(5000); await p.goto(LAB + ruta); await p.waitForTimeout(1200); await antes(p); await p.waitForTimeout(500);
  const alto = await p.evaluate(() => document.documentElement.scrollHeight); let k = 0;
  for (let y = 0; y < Math.min(alto, h * 3); y += h * 0.8) {
    await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(150);
    const textos = await p.evaluate(() => { const salida = []; const caminante = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = caminante.nextNode(); n; n = caminante.nextNode()) { if (!n.data.trim()) continue; const e = n.parentElement; const s = getComputedStyle(e); if (s.visibility === "hidden") continue; const r = document.createRange(); r.selectNodeContents(n);
        let o = 1; for (let a = e; a; a = a.parentElement) o *= +getComputedStyle(a).opacity;
        for (const q of r.getClientRects()) { if (q.width < 3 || q.height < 6 || q.top < 0 || q.bottom > innerHeight || q.left < 0 || q.right > innerWidth) continue; if ([[.5, .5], [.02, .15], [.98, .15], [.02, .85], [.98, .85]].some(([i, j]) => { const m = document.elementFromPoint(q.x + q.width * i, q.y + q.height * j); return !m || !(e.contains(m) || m.contains(e)); })) continue; /* tapada a medias: no cuenta */ salida.push({ t: n.data.trim().slice(0, 30), color: s.color, o, px: parseFloat(s.fontSize), peso: +s.fontWeight, x: q.x, y: q.y, w: q.width, h: q.height, apagado: !!e.closest("[aria-disabled=true]") }); } }
      return salida; });
    const estilo = await p.addStyleTag({ content: "*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important;transition:none!important}" });
    await p.waitForTimeout(120); const archivo = `${V}/${nombre}-${k++}.png`; await p.screenshot({ path: archivo }); await estilo.evaluate((e) => e.remove()); trabajos.push({ archivo, textos });
  }
  await c.close();
});
const T = [1180, 820], C = [390, 844]; const tocar = (nombre) => async (p) => p.getByRole("button", { name: nombre }).first().tap();
const sacar = async (p) => { await p.getByLabel("¿Cómo le dicen a ese aparato?").fill("Teléfono de Lupita"); await p.getByRole("button", { name: "Sacar el código" }).tap(); await p.getByRole("img", { name: /vincular/ }).waitFor(); };
const malo = async (p) => { await p.getByLabel("Escribe el código").fill("aaaa aaaa"); await p.getByRole("button", { name: "Vincular" }).tap(); };
await Promise.all([
  medir("aparatos", T, "/aparatos"), medir("aparatos-tel", C, "/aparatos"), medir("aparatos-boleto", C, "/aparatos", sacar), medir("aparatos-quitar", C, "/aparatos", tocar(/^Quitar/)), medir("vincular", T, "/vincular"), medir("vincular-malo", C, "/vincular", malo),
  medir("mesas", T, "/mesas"), medir("mesas-tel", C, "/mesas"), medir("mesas-tel2", C, "/mesas", tocar(/^Mesas$/)), medir("cocina", T, "/cocina"), medir("cocina-tel", C, "/cocina"), medir("barra", T, "/barra"), medir("barra-tel", C, "/barra"), medir("qr", T, "/mesas/qr"), medir("entrar", T, "/login"), medir("entrar-tel", C, "/login"),
  medir("cuenta", T, "/mesas", (p) => p.locator("button[data-aviso]").first().tap()), medir("libre", T, "/mesas", (p) => p.locator("button[data-aviso]").nth(5).tap()), medir("cuenta-tel", C, "/mesas", async (p) => { await tocar(/^Mesas$/)(p); await p.locator("button[data-aviso]").first().tap(); await p.waitForTimeout(500); await p.locator("[role=dialog] article").last().locator("button").last().scrollIntoViewIfNeeded(); }), medir("menu", T, "/mesas", tocar("Menú")),
  medir("dieciseis", T, "/mesas", undefined, "plutarco"), medir("dieciseis-tel", C, "/mesas", tocar(/^Mesas$/), "plutarco"),
  medir("corregir", T, "/mesas", tocar("Corregir")), medir("aviso", T, "/mesas", (p) => p.getByRole("button", { name: "Ya voy" }).first().waitFor()),
  ...["Pedidos", "Reservaciones", "Reseñas", "Carta", "Números"].map((s) => medir(`panel-${s}`, T, "/admin", tocar(new RegExp("^" + s)))),
]);
const lista = [["mesas", 1], ["mesas", 2], ["mesas", 3], ["mesas", 4], ["mesas", 5], ["mesas", 6], ["cocina", 1], ["barra", 1]];
await Promise.all(lista.map(([pagina, n]) => medir(`muestra-${pagina}-${n}`, T, `/__muestra?pagina=${pagina}&n=${n}`)));
await b.close(); writeFileSync(`${V}/trabajos.json`, JSON.stringify(trabajos)); process.exit(0);
