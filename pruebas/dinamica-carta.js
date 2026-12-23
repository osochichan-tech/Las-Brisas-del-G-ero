/* =============================================================
   dinamica-carta.js — Lo dinámico de la carta (en un navegador de verdad)

   Uso (con el servidor local corriendo en el puerto 8765):
     python3 -m http.server 8765        (en otra terminal)
     node pruebas/dinamica-carta.js

   Revisa la portada pintada, que los platillos no hagan esperar,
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
  const fondos = (pagina, selector) => pagina.locator(selector).evaluateAll((es) => es.map((e) => getComputedStyle(e).backgroundColor));
  const AZUL = "rgb(30, 44, 107)";   // --color-azul-cinta
  const enCelular = await abrirCarta(navegador, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const cintas = await fondos(enCelular.p, "h1 span");
  revisar(cintas.length === 2 && cintas.every((c) => c === AZUL) && (await fondos(p, "h1"))[0] === AZUL, "   en cintas azules, como en su carta impresa: dos en celular, una en computadora");
  revisar(await p.locator(".carta-portada .mural").getAttribute("aria-hidden") === "true", "   la pintura es adorno: el lector de pantalla no la lee");
  const primero = await enCelular.p.locator(".renglon").first().evaluate((r) => r.getBoundingClientRect().bottom);
  await enCelular.ctx.close();
  revisar(primero < 844, `   es corta: en la primera pantalla del celular ya hay platillos (${Math.round(primero)}px de 844)`);
  // Lejos y cerca: al bajar 120px, el cielo se recorre menos que las olas, y las olas menos que la página
  const lugares = () => p.evaluate(() => Object.fromEntries(["cielo", "ola-fondo", "ola-media"].map((c) => [c, document.querySelector(`.carta-portada [data-capa="${c}"]`).getBoundingClientRect().top])));
  const arriba = await lugares();
  await bajarA(p, 120);
  await p.waitForTimeout(250);
  const abajo = await lugares();
  const [cielo, fondo, media] = ["cielo", "ola-fondo", "ola-media"].map((c) => Math.round(arriba[c] - abajo[c]));
  revisar(cielo < fondo && fondo < media && media < 120, `   la pintura tiene fondo: al bajar 120px el cielo se mueve ${cielo}, las olas de atrás ${fondo} y las de adelante ${media}`);
  await bajarA(p, 2500);
  await p.waitForTimeout(250);
  const meciendose = await p.locator(".carta-portada .mural__ola img").first().evaluate((i) => getComputedStyle(i).animationPlayState);
  revisar(meciendose === "paused", `   fuera de la pantalla las olas no gastan batería (${meciendose})`);

  console.log("2. Los platillos no hacen esperar");
  // La carta se consulta muchas veces seguidas: nada de "aparecer" al bajar
  await bajarA(p, 0);
  await p.waitForTimeout(300);
  const ocultas = await p.locator(".categoria").evaluateAll((cs) => cs.filter((c) => parseFloat(getComputedStyle(c).opacity) < 0.99).length);
  revisar(ocultas === 0, `   todas las categorías están listas desde el principio (${ocultas} ocultas)`);
  await p.locator("[data-filtros] button").nth(2).click();
  await p.waitForTimeout(250);
  const ocultasFiltro = await p.locator("[data-carta]").evaluate((c) => parseFloat(getComputedStyle(c).opacity));
  revisar(ocultasFiltro > 0.99, `   al filtrar, en un cuarto de segundo ya se leen (${ocultasFiltro})`);
  await p.locator("[data-filtros] button").first().click();
  await p.waitForTimeout(400);

  console.log("3. «Antes de pedir»: como el platillo que cambia en el video");
  const avisos = p.locator(".avisos");
  const tituloAvisos = avisos.getByRole("heading", { level: 2, name: "Antes de pedir" });
  const altoTitulo = (await tituloAvisos.boundingBox())?.height ?? 0;
  revisar(altoTitulo > 20, `   título visible «Antes de pedir» (mide ${Math.round(altoTitulo)}px)`);
  revisar(await avisos.locator("li.aviso h3").count() === 3, "   los tres avisos en una lista");
  revisar(await avisos.locator(".avisos__plato[aria-hidden='true']").count() === 1, "   el «plato» es decorativo (oculto al lector)");
  revisar(await avisos.locator(".aviso__numero").count() === 0, "   los avisos no van numerados (no son pasos en orden)");
  await bajarHasta(p, ".avisos");
  await p.waitForTimeout(400);
  const escena = avisos.locator(".avisos__escena");
  revisar(await escena.getAttribute("data-activo") === "0", "   empieza con «Cancelaciones»");
  await avisos.locator("li.aviso").nth(1).hover();
  await p.waitForTimeout(1100);
  const contador = (await avisos.locator(".avisos__contador").textContent()).replace(/\s+/g, " ");
  revisar(await escena.getAttribute("data-activo") === "1" && contador.trim() === "Alimentos crudos", `   al pasar el mouse cambia el plato («${contador.trim()}»)`);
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
  const tamano = p.locator("[data-hoja-platillo]");
  if (await tamano.isVisible()) await tamano.locator("[data-confirmar-platillo], button[type='submit']").first().click();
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
  await p.waitForTimeout(600);
  await bajarA(p, 200);
  await p.waitForTimeout(200);
  const quietas = await p.locator(".carta-portada .mural__capa").evaluateAll((cs) => cs.every((c) => !c.style.transform && getComputedStyle(c.querySelector("img")).animationName === "none"));
  revisar(quietas, "   la pintura se queda quieta: ni parallax ni olas meciéndose");
  revisar(await opacidad(p.locator(".categoria").last()) > 0.99, "   las categorías se ven desde el principio");
  const aro = await p.locator(".avisos__aro").evaluate((a) => getComputedStyle(a).animationName);
  revisar(aro === "none", `   el aro del plato no gira (${aro})`);
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  await navegador.close();
  console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
