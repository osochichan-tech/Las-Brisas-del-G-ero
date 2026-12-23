// Graba el recorrido con los tres aparatos juntos. Los cuadros salen de Chrome tal como se dibujan (screencast).
import { mkdirSync, rmSync, writeFileSync } from "node:fs"; import { chromium, conectarTelefono, LAB, qr, sql } from "./aparatos.mjs";
rmSync("cuadros", { recursive: true, force: true }); mkdirSync("cuadros");
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, hasTouch: true }); ctx.setDefaultTimeout(8000); await conectarTelefono(ctx);
await ctx.addInitScript(() => { if (location.port === "8790") localStorage.setItem("brisas-sucursal", "cubitos"); window.golpes = []; const s = OscillatorNode.prototype.start, f = OscillatorNode.prototype.stop;
  OscillatorNode.prototype.start = function (t) { this.t0 = t; return s.call(this, t); }; OscillatorNode.prototype.stop = function (t) { golpes.push([this.frequency.value, Date.now() / 1000 + (this.t0 - this.context.currentTime), t - this.t0]); return f.call(this, t); }; });
const p = await ctx.newPage(); await p.goto(`${LAB}/__entrar`); await p.goto(`${LAB}/__escenario`);
const marco = (id) => p.frameLocator(`#${id}`); const tel = marco("tel"), mesero = marco("mesero"), cocina = marco("cocina"); const pausa = (ms) => p.waitForTimeout(ms);
const url = await qr(6); await p.evaluate((u) => { tel.src = u; mesero.src = "/mesas"; cocina.src = "/cocina"; }, url);
await tel.locator("[data-carta][data-origen]").waitFor(); await mesero.locator("button[data-aviso]").first().waitFor(); await cocina.locator("h1").waitFor();
await mesero.locator("h1").tap(); await cocina.locator("h1").tap(); await pausa(1500);
let aqui = [960, 700];
async function dedo(l, { espera = 260 } = {}) { await l.waitFor(); await l.scrollIntoViewIfNeeded(); await pausa(120); const c = await l.boundingBox(); const [x, y] = [c.x + c.width / 2, c.y + c.height / 2]; aqui = [x, y];
  await p.evaluate(([x, y]) => { const d = document.querySelector(".dedo"); d.style.opacity = 1; d.style.transform = `translate(${x}px, ${y}px)`; }, [x, y]); await pausa(440 + espera);
  await p.evaluate(() => { document.querySelector(".dedo").style.scale = .78; }); await pausa(90); await l.tap(); await p.evaluate(() => { document.querySelector(".dedo").style.scale = 1; }); }
const soltar = () => p.evaluate(() => { document.querySelector(".dedo").style.opacity = 0; });
async function decir(t) { await p.evaluate(() => { document.querySelector(".pie p").style.opacity = 0; }); await pausa(200); await p.evaluate((t) => { const e = document.querySelector(".pie p"); e.textContent = t; e.style.opacity = 1; }, t); }
const cdp = await ctx.newCDPSession(p); const cuadros = []; cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => { const n = `cuadros/${String(cuadros.length).padStart(5, "0")}.jpg`; writeFileSync(n, Buffer.from(data, "base64")); cuadros.push([n.slice(8), metadata.timestamp]); cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); });
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: 1920, maxHeight: 1080 });
const pend = mesero.locator("li[data-tipo]").filter({ hasText: /Mesa 6(?!\d)/ }); const papel = cocina.locator("ul > li").filter({ hasText: /Mesa 6(?!\d)/ }); const ventana = tel.locator("[data-dialogo-pedido]");
const renglon = (n) => tel.locator(".renglon").filter({ has: tel.getByText(n, { exact: true }) });
await decir("El cliente escanea el código de su mesa y pide"); await pausa(1300);
await dedo(renglon("Empanada de camarón").locator("[data-agregar-platillo]")); await pausa(350); await dedo(renglon("Empanada de camarón").locator("[data-agregar-platillo]"), { espera: 0 }); await pausa(500);
await dedo(renglon("Torre de mariscos").locator("[data-agregar-platillo]")); await pausa(800);
await dedo(tel.locator("[data-barra-pedido]")); await pausa(900); await dedo(ventana.locator("[data-nota]").last()); await ventana.locator("[data-nota]").last().pressSequentially("Con la salsa aparte", { delay: 45 }); await pausa(500);
await dedo(ventana.getByRole("button", { name: "Enviar a mi mesero" })); await soltar(); await decir("Al mesero le llega en ese momento, y suena el timbre"); await pend.waitFor(); await pausa(2600);
await dedo(pend.getByRole("button", { name: "Mandar a la cocina" })); await soltar(); await decir("Lo confirma, y la comanda se cuelga en la cocina"); await papel.waitFor(); await pausa(2600);
await dedo(papel.getByRole("button", { name: "Ya está" })); await soltar(); await decir("Cuando está lista, el mesero se entera"); await pend.waitFor(); await pausa(2400);
await dedo(pend.getByRole("button", { name: "Ya la entregué" })); await pausa(1500);
await decir("El cliente pide la cuenta desde su mesa"); await dedo(ventana.getByRole("button", { name: "Cerrar" })); await pausa(600); await dedo(tel.locator("[data-abrir-llamada]")); await pausa(700); await dedo(tel.locator("[data-dialogo-llamada]").getByRole("button", { name: "La cuenta, por favor" })); await soltar(); await pend.waitFor(); await pausa(1800);
await decir("Se cobra, y la mesa queda libre"); await dedo(pend.getByRole("button", { name: "Ver cuenta" })); await pausa(1500); await dedo(mesero.getByRole("button", { name: /Ya pagó/ })); await soltar(); await pausa(2800);
await cdp.send("Page.stopScreencast"); const fin = Date.now() / 1000; const golpes = (await Promise.all(p.frames().map((f) => f.evaluate(() => window.golpes ?? [])))).flat();
writeFileSync("cuadros/datos.json", JSON.stringify({ cuadros, fin, golpes })); console.log(cuadros.length, "cuadros en", (fin - cuadros[0][1]).toFixed(1), "s;", golpes.length / 3, "golpes de timbre"); await b.close(); await sql.end();
