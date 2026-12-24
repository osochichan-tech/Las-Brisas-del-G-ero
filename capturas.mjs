// Las capturas del README: la página (8765) y el laboratorio (8790)
import { aparato, chromium, conectarTelefono, qr } from "./aparatos.mjs"; import { mkdirSync } from "node:fs";
mkdirSync("salida/capturas", { recursive: true }); const V = "salida/capturas/"; const b = await chromium.launch();
const pagina = async (nombre, w, h, dpr, url, antes) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: w < 500, hasTouch: w < 500 }); await c.route("**/*.supabase.co/**", (r) => r.abort()); const p = await c.newPage(); await p.goto(url); await p.waitForTimeout(2500); if (antes) await antes(p); await p.screenshot({ path: `${V}${nombre}.png` }); await c.close(); };
const WEB = "http://localhost:8765/";
await Promise.all([
  pagina("inicio-escritorio", 1440, 900, 1, WEB + "index.html"), pagina("inicio-celular", 390, 844, 2, WEB + "index.html"),
  pagina("carta-escritorio", 1440, 900, 1, WEB + "carta.html"),
  pagina("carta-celular", 390, 844, 2, WEB + "carta.html", async (p) => { await p.locator("[data-filtros], .filtros").first().getByRole("button", { name: /^Cócteles/ }).first().tap(); await p.waitForTimeout(900); }),
]);
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); ctx.setDefaultTimeout(6000); await conectarTelefono(ctx);
const [mesero, cocina, barra] = await Promise.all(["/mesas", "/cocina", "/barra"].map((ruta) => aparato(b, 1180, 820, ruta))); await mesero.locator("li[data-tipo]").first().waitFor(); await mesero.locator("h1").tap(); await cocina.locator("h1").tap(); await barra.locator("h1").tap();
const tel = await ctx.newPage(); await tel.goto(await qr(6)); await tel.waitForSelector("[data-carta][data-origen]");
const agregar = (n) => tel.locator(".renglon").filter({ has: tel.getByText(n, { exact: true }) }).locator("[data-agregar-platillo]").first().tap();
await agregar("Torre de mariscos"); await agregar("Empanada de camarón"); await agregar("Empanada de camarón"); await tel.locator("[data-barra-pedido]").tap(); await tel.waitForTimeout(500);
const v = tel.locator("[data-dialogo-pedido]"); await v.locator("[data-nota]").first().fill("Sin pepino"); await v.getByRole("button", { name: "Enviar a mi mesero" }).tap(); await v.locator(".comanda [data-sello]").first().waitFor(); await tel.waitForTimeout(700); await tel.screenshot({ path: V + "mesa-celular.png" });
await mesero.waitForTimeout(500); await mesero.screenshot({ path: V + "restaurante-mesas.png" }); await cocina.screenshot({ path: V + "restaurante-cocina.png" }); await barra.screenshot({ path: V + "restaurante-barra.png" }); await b.close(); await (await import("./aparatos.mjs")).sql.end();
