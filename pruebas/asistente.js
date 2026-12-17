/* =============================================================
   asistente.js — La burbuja del asistente (en un navegador de verdad)

   Uso (con el servidor local corriendo en el puerto 8765):
     python3 -m http.server 8765        (en otra terminal)
     node pruebas/asistente.js

   La Edge Function NO se llama de verdad: page.route intercepta la
   petición y responde lo que la prueba quiera (respuesta, error,
   respuesta con HTML "tramposo"...). Así no gastamos el cupo de Gemini.
   ============================================================= */

const { chromium } = require("playwright");

const BASE = "http://localhost:8765";

let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

const proxy = process.env.HTTPS_PROXY
  ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" }
  : undefined;

/** Abre una página con la función simulada. `responder(cuerpo)` decide qué contesta. */
async function abrir(navegador, pagina, responder, opciones = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 }, ...opciones });
  const p = await ctx.newPage();
  const errores = [];
  const peticiones = [];
  p.on("pageerror", (e) => errores.push(e.message));
  await p.route("**/functions/v1/asistente", async (ruta) => {
    const cuerpo = JSON.parse(ruta.request().postData() || "{}");
    peticiones.push(cuerpo);
    const { estado = 200, datos, espera = 0 } = await responder(cuerpo);
    if (espera) await new Promise((r) => setTimeout(r, espera));
    await ruta.fulfill({ status: estado, contentType: "application/json", body: JSON.stringify(datos) });
  });
  await p.goto(`${BASE}/${pagina}`);
  await p.waitForLoadState("networkidle");
  return { ctx, p, errores, peticiones };
}

const contesta = (texto, espera = 0) => async () => ({ datos: { respuesta: texto }, espera });

(async () => {
  const navegador = await chromium.launch({ proxy });

  console.log("1. La burbuja reemplaza al WhatsApp flotante");
  let { ctx, p, errores, peticiones } = await abrir(navegador, "carta.html", contesta("Abrimos de 9:00 am a 7:00 pm.", 300));
  const burbuja = p.locator("button.burbuja-flotante--asistente");
  revisar(await burbuja.count() === 1, "   hay un botón del asistente");
  revisar(await p.locator("a.burbuja-flotante--whatsapp").count() === 0, "   ya no está el enlace flotante de WhatsApp");
  revisar((await burbuja.getAttribute("aria-label")) === "Abrir el asistente", "   con nombre para lectores de pantalla");
  revisar((await burbuja.getAttribute("aria-expanded")) === "false", "   aria-expanded empieza en false");
  const panel = p.locator("#asistente");
  revisar(await panel.isHidden(), "   el panel empieza cerrado");

  console.log("2. Abrir");
  await burbuja.click();
  revisar(await panel.isVisible(), "   se abre el panel");
  revisar((await burbuja.getAttribute("aria-expanded")) === "true", "   aria-expanded pasa a true");
  revisar(await p.evaluate(() => document.activeElement?.id) === "asistente-pregunta", "   el cursor queda en la caja de texto");
  const saludo = await panel.locator("[data-asistente-platica] > p").first().textContent();
  revisar(saludo.includes("Las Brisas"), "   saluda al abrir");
  const whatsapp = panel.getByRole("link", { name: /WhatsApp/ });
  revisar((await whatsapp.getAttribute("href") ?? "").startsWith("https://wa.me/527712211301"), "   adentro sigue el enlace a WhatsApp");
  revisar((await panel.textContent()).includes("datos personales"), "   avisa que no escriban datos personales");

  console.log("3. Preguntar");
  await p.locator("#asistente-pregunta").fill("   ");
  await p.locator("#asistente-pregunta").press("Enter");
  await p.waitForTimeout(200);
  revisar(peticiones.length === 0, "   un mensaje vacío no se manda");
  await p.locator("#asistente-pregunta").fill("¿A qué hora abren?");
  await p.locator("#asistente-pregunta").press("Enter");
  await p.waitForTimeout(100);
  revisar(await panel.locator("[data-asistente-escribiendo]").isVisible(), "   mientras espera, se ve «escribiendo…»");
  revisar(await panel.locator("[data-asistente-enviar]").isDisabled(), "   y el botón de enviar se desactiva");
  await p.waitForTimeout(500);
  const ultimos = await panel.locator("[data-asistente-platica] > p").allTextContents();
  revisar(ultimos.at(-2)?.includes("¿A qué hora abren?"), "   se ve la pregunta");
  revisar(ultimos.at(-1)?.includes("Abrimos de 9:00 am a 7:00 pm."), "   y la respuesta");
  const enviado = peticiones[0]?.mensajes;
  revisar(enviado?.at(-1)?.rol === "cliente" && enviado.at(-1).texto === "¿A qué hora abren?", "   la petición lleva la pregunta");
  revisar(enviado?.every((m) => m.rol === "cliente" || m.rol === "asistente"), "   solo con roles cliente/asistente");
  revisar(!enviado?.some((m) => m.texto.includes("Pregúntame")), "   el saludo fijo no se manda (no gasta cupo)");
  revisar(await p.locator("#asistente-pregunta").inputValue() === "", "   la caja se vacía");
  revisar(await panel.locator("[data-asistente-enviar]").isEnabled(), "   y se puede volver a enviar");
  const log = panel.locator("[role='log']");
  revisar(await log.count() === 1 && (await log.evaluate((e) => e.tagName)) === "DIV", "   la plática es un div role=log (se lee sola)");
  revisar((await log.getAttribute("tabindex")) === "0" && Boolean(await log.getAttribute("aria-label")), "   se puede enfocar con el teclado para desplazarla");

  console.log("4. Sugerencias");
  const sugerencia = panel.locator("[data-asistente-sugerencia]").first();
  const textoSugerencia = (await sugerencia.textContent()).trim();
  await sugerencia.click();
  await p.waitForTimeout(600);
  revisar(peticiones[1]?.mensajes.at(-1).texto === textoSugerencia, `   tocar «${textoSugerencia}» la pregunta`);
  revisar(peticiones[1]?.mensajes.length === 3, "   con lo anterior de la plática");

  console.log("5. Cerrar");
  await p.keyboard.press("Escape");
  revisar(await panel.isHidden(), "   Escape cierra");
  revisar(await p.evaluate(() => document.activeElement?.classList.contains("burbuja-flotante--asistente")), "   el foco regresa a la burbuja");
  await burbuja.click();
  revisar((await panel.locator("[data-asistente-platica] > p").count()) >= 5, "   al reabrir, la plática sigue ahí");
  await panel.getByRole("button", { name: "Cerrar el asistente" }).click();
  revisar(await panel.isHidden(), "   el botón × también cierra");
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  console.log("6. Una respuesta con HTML se muestra como texto");
  ({ ctx, p, errores } = await abrir(navegador, "index.html", contesta('<img src=x onerror="window.__hackeo=1">Hola')));
  await p.locator("button.burbuja-flotante--asistente").click();
  await p.locator("#asistente-pregunta").fill("hola");
  await p.locator("#asistente-pregunta").press("Enter");
  await p.waitForTimeout(500);
  revisar(await p.locator("#asistente img").count() === 0, "   no se crea ninguna imagen");
  revisar(await p.evaluate(() => window.__hackeo) === undefined, "   no corre código ajeno");
  revisar((await p.locator("[data-asistente-platica] > p").last().textContent()).includes("<img"), "   se ve el texto tal cual");
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  console.log("7. Si el asistente no puede contestar");
  for (const [nombre, respuesta] of [
    ["sin configurar", { estado: 503, datos: { error: "sin-configurar" } }],
    ["muchas preguntas", { estado: 429, datos: { error: "muchas-preguntas" } }],
  ]) {
    ({ ctx, p } = await abrir(navegador, "carta.html", async () => respuesta));
    await p.locator("button.burbuja-flotante--asistente").click();
    await p.locator("#asistente-pregunta").fill("hola");
    await p.locator("#asistente-pregunta").press("Enter");
    await p.waitForTimeout(500);
    const ultimo = p.locator("[data-asistente-platica] > p").last();
    const texto = await ultimo.textContent();
    revisar(texto.includes("WhatsApp") && await ultimo.getByRole("link").count() === 1, `   ${nombre}: manda a WhatsApp con enlace`);
    revisar(await p.locator("#asistente-pregunta").isEnabled(), `   ${nombre}: se puede volver a intentar`);
    await ctx.close();
  }

  console.log("8. En el celular");
  ({ ctx, p, errores } = await abrir(navegador, "index.html", contesta("Hola"), { viewport: { width: 390, height: 844 } }));
  await p.locator("button.burbuja-flotante--asistente").click();
  const caja = await p.locator("#asistente").boundingBox();
  revisar(caja.x >= 0 && caja.x + caja.width <= 390, `   el panel cabe a lo ancho (${Math.round(caja.x)}–${Math.round(caja.x + caja.width)})`);
  revisar(caja.y >= 0 && caja.y + caja.height <= 844, "   y a lo alto");
  const ancho = await p.evaluate(() => document.documentElement.scrollWidth);
  revisar(ancho <= 390, `   la página no se desborda (${ancho}px)`);
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  await navegador.close();
  console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
