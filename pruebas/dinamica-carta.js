/* =============================================================
   dinamica-carta.js — Lo dinámico de la carta (en un navegador de verdad)

   Uso (con el servidor local corriendo en el puerto 8765):
     python3 -m http.server 8765        (en otra terminal)
     node pruebas/dinamica-carta.js

   Revisa la portada animada, las categorías que aparecen al bajar,
   la sección "Antes de pedir" (inspirada en el video del platillo
   que cambia) y que con "reducir movimiento" todo se quede quieto.
   ============================================================= */

const { chromium } = require("playwright");

const URL_CARTA = "http://localhost:8765/carta.html";

let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

const proxy = process.env.HTTPS_PROXY
  ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" }
  : undefined;

async function abrirCarta(navegador, opciones = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 }, ...opciones });
  const p = await ctx.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));
  await p.goto(URL_CARTA);
  await p.waitForSelector("[data-carta][data-origen]", { timeout: 15000 });
  return { ctx, p, errores };
}

const bajarA = (p, y) => p.evaluate((y) => window.scrollTo(0, y), y);
const bajarHasta = (p, selector) => p.locator(selector).first().evaluate((e) => e.scrollIntoView({ block: "center" }));
const opacidad = (loc) => loc.evaluate((e) => parseFloat(getComputedStyle(e).opacity));

(async () => {
  const navegador = await chromium.launch({ proxy });
  let { ctx, p, errores } = await abrirCarta(navegador);

  console.log("1. Portada de la carta");
  const titulo = await p.locator("h1").evaluate((h) => h.textContent.replace(/\s+/g, " ").trim());
  revisar(titulo === "Todo se prepara al momento", `   el título se lee completo ("${titulo}")`);
  revisar(await p.locator("h1 .palabra").count() === 5, "   el título va palabra por palabra (5)");
  revisar(await p.locator(".carta-portada .burbujas span").count() >= 10, "   burbujas");
  revisar(await p.locator(".carta-portada .rayos span").count() === 4, "   cuatro rayos de luz");
  await p.mouse.move(500, 250);
  await p.waitForTimeout(100);
  const mx = await p.locator(".carta-portada").evaluate((s) => s.style.getPropertyValue("--mx"));
  revisar(mx.endsWith("px"), `   luz que sigue al mouse (--mx: ${mx})`);
  await p.waitForTimeout(2200);
  const opFoto = await opacidad(p.locator(".carta-portada__foto"));
  revisar(Math.abs(opFoto - 0.45) < 0.02, `   la foto termina tenue para que el texto se lea (${opFoto})`);
  await bajarA(p, 200);
  await p.waitForTimeout(250);
  const foto = await p.locator(".carta-portada__foto").evaluate((f) => f.style.transform);
  revisar(foto.includes("translateY"), `   parallax en la foto (${foto})`);

  console.log("2. Categorías que aparecen al bajar");
  await bajarA(p, 0);
  await p.waitForTimeout(300);
  const ultima = p.locator(".categoria").last();
  revisar(await opacidad(ultima) < 0.5, "   las de abajo esperan a que llegues");
  const alto = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= alto; y += 400) { await bajarA(p, y); await p.waitForTimeout(50); }
  await p.waitForTimeout(900);
  const ocultas = await p.locator(".categoria").evaluateAll((cs) => cs.filter((c) => parseFloat(getComputedStyle(c).opacity) < 0.99).length);
  revisar(ocultas === 0, `   al bajar aparecen todas (${ocultas} ocultas)`);
  const mueve = await p.locator(".categoria").first().evaluate((c) => getComputedStyle(c).transform);
  revisar(mueve === "none", "   aparecen sin moverse (así un toque nunca cae fuera del botón)");
  // Con un filtro, las categorías se dibujan de nuevo: también deben verse
  await bajarA(p, 0);
  await p.locator("[data-filtros] button").nth(2).click();
  await p.waitForTimeout(1200);
  const ocultasFiltro = await p.locator(".categoria").evaluateAll((cs) => cs.filter((c) => c.getBoundingClientRect().top < innerHeight && parseFloat(getComputedStyle(c).opacity) < 0.99).length);
  revisar(ocultasFiltro === 0, `   después de filtrar, las que están en pantalla se ven (${ocultasFiltro} ocultas)`);
  await p.locator("[data-filtros] button").first().click();
  await p.waitForTimeout(400);

  console.log("3. «Antes de pedir»: como el platillo que cambia en el video");
  const avisos = p.locator(".avisos");
  const tituloAvisos = avisos.getByRole("heading", { level: 2, name: "Antes de pedir" });
  const altoTitulo = (await tituloAvisos.boundingBox())?.height ?? 0;
  revisar(altoTitulo > 20, `   título visible «Antes de pedir» (mide ${Math.round(altoTitulo)}px)`);
  revisar(await avisos.locator("li.aviso h3").count() === 3, "   los tres avisos en una lista");
  revisar(await avisos.locator(".avisos__plato[aria-hidden='true']").count() === 1, "   el «plato» es decorativo (oculto al lector)");
  revisar(await avisos.locator("svg.corrientes[aria-hidden='true'] .corriente").count() >= 3, "   las tres corrientes de luz");
  await bajarA(p, 0);
  await p.waitForTimeout(200);
  const trazo = () => avisos.locator(".corrientes").evaluate((c) => parseFloat(getComputedStyle(c).getPropertyValue("--trazo")));
  const trazoArriba = await trazo();
  await bajarHasta(p, ".avisos");
  await p.waitForTimeout(400);
  const trazoAbajo = await trazo();
  revisar(trazoArriba < 0.2 && trazoAbajo > 0.9, `   se dibujan al bajar (${trazoArriba.toFixed(2)} → ${trazoAbajo.toFixed(2)})`);
  const escena = avisos.locator(".avisos__escena");
  revisar(await escena.getAttribute("data-activo") === "0", "   empieza con «Cancelaciones»");
  await avisos.locator("li.aviso").nth(1).hover();
  await p.waitForTimeout(1100);
  const contador = (await avisos.locator(".avisos__contador").textContent()).replace(/\s+/g, " ");
  revisar(await escena.getAttribute("data-activo") === "1" && contador.includes("02") && contador.includes("Alimentos crudos"), `   al pasar el mouse cambia el plato («${contador.trim()}»)`);
  const enlace = avisos.getByRole("link", { name: "771 221 1301" });
  revisar((await enlace.getAttribute("href")).includes("cotizar%20un%20banquete"), "   el teléfono de banquetes sigue llevando a WhatsApp");
  await enlace.focus();
  await p.waitForTimeout(1100);
  revisar(await escena.getAttribute("data-activo") === "2", "   con el teclado también cambia (al llegar al enlace de banquetes)");
  revisar(await avisos.locator(".avisos__plato .avisos__icono").count() === 3, "   un dibujo por aviso");

  console.log("4. WhatsApp flotante");
  const fab = p.locator("a.whatsapp-flotante");
  revisar(await fab.count() === 1 && Boolean(await fab.getAttribute("aria-label")), "   botón flotante con nombre");
  await bajarA(p, 0);
  await p.locator(".categoria").first().getByRole("button").first().click();
  const tamano = p.locator("[data-dialogo-tamano]");
  if (await tamano.isVisible()) await tamano.locator("[data-confirmar-tamano], button[type='submit']").first().click();
  await p.locator("[data-barra-pedido]").waitFor({ state: "visible" });
  await p.waitForTimeout(400);
  const fabArriba = await p.evaluate(() => document.querySelector(".whatsapp-flotante").getBoundingClientRect().bottom <= document.querySelector("[data-barra-pedido]").getBoundingClientRect().top);
  revisar(fabArriba, "   se sube para no encimarse con la barra del pedido");
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  console.log("4b. En el celular, el WhatsApp flotante no tapa los «+»");
  ({ ctx, p, errores } = await abrirCarta(navegador, { viewport: { width: 390, height: 844 } }));
  const fabCel = p.locator("a.whatsapp-flotante");
  const fabVisible = () => fabCel.evaluate((f) => getComputedStyle(f).visibility === "visible");
  // Bajamos poco a poco, como un dedo: así main.js nota la dirección
  for (let y = 0; y <= 1500; y += 150) { await bajarA(p, y); await p.waitForTimeout(40); }
  await p.waitForTimeout(500);
  revisar(!(await fabVisible()), "   al bajar se esconde junto con el menú");
  for (let y = 1500; y >= 1200; y -= 100) { await bajarA(p, y); await p.waitForTimeout(40); }
  await p.waitForTimeout(500);
  revisar(await fabVisible(), "   al subir regresa");
  await ctx.close();

  console.log("5. Con «reducir movimiento»");
  ({ ctx, p, errores } = await abrirCarta(navegador, { reducedMotion: "reduce" }));
  revisar(await p.locator(".carta-portada .burbujas").isHidden() && await p.locator(".carta-portada .rayos").isHidden(), "   sin burbujas ni rayos");
  await p.waitForTimeout(600);
  revisar(Math.abs(await opacidad(p.locator(".carta-portada__foto")) - 0.45) < 0.02, "   la foto se ve tenue como siempre");
  await bajarA(p, 200);
  await p.waitForTimeout(200);
  revisar(!(await p.locator(".carta-portada__foto").evaluate((f) => f.style.transform)).includes("translateY"), "   sin parallax");
  revisar(await opacidad(p.locator(".categoria").last()) > 0.99, "   las categorías se ven desde el principio");
  const aro = await p.locator(".avisos__aro").evaluate((a) => getComputedStyle(a).animationName);
  revisar(aro === "none", `   el aro del plato no gira (${aro})`);
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  await navegador.close();
  console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
