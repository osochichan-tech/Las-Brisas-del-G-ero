/* =============================================================
   asistente.js — "Pregúntale al Güero" (en un navegador de verdad)

   Uso (con el servidor local corriendo en el puerto 8765):
     python3 -m http.server 8765        (en otra terminal)
     node pruebas/asistente.js

   NO gasta créditos de IA: Playwright intercepta la llamada a Floot
   (/_api/asistente) y contesta él, con respuestas inventadas.
   ============================================================= */

const { chromium } = require("playwright");

let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

const proxy = process.env.HTTPS_PROXY
  ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" }
  : undefined;

/** Abre una página; `contestar(cuerpo)` decide qué responde la "IA" falsa. */
async function abrir(navegador, ruta, contestar, viewport = { width: 1280, height: 800 }) {
  const pagina = await navegador.newPage({ viewport });
  const errores = [];
  const enviados = [];
  pagina.on("pageerror", (e) => errores.push(e.message));
  await pagina.route("**/_api/asistente", async (r) => {
    const cuerpo = r.request().postDataJSON();
    enviados.push(cuerpo);
    const { status, datos } = contestar(cuerpo);
    await r.fulfill({ status, contentType: "application/json", body: JSON.stringify(datos) });
  });
  await pagina.goto(`http://localhost:8765/${ruta}`);
  await pagina.waitForSelector(".asistente-boton");
  return { pagina, errores, enviados };
}

const globos = (p) => p.$$eval(".asistente__globo:not(.asistente__escribiendo)", (g) => g.map((x) => x.textContent));

(async () => {
  const navegador = await chromium.launch({ proxy });

  console.log("\n1. Inicio: abrir, preguntar y cerrar");
  {
    const { pagina, errores, enviados } = await abrir(navegador, "index.html", () => ({
      status: 200,
      datos: { respuesta: 'Cuesta $295 <img src=x onerror="window.hackeado=1">' },
    }));
    revisar(await pagina.isVisible(".whatsapp-flotante"), "WhatsApp sigue en su lugar");
    revisar(await pagina.$eval("#asistente", (p) => p.inert), "el panel cerrado no se puede tocar (inert)");

    await pagina.click(".asistente-boton");
    revisar((await pagina.evaluate(() => document.activeElement.id)) === "asistente-pregunta", "al abrir, el cursor va a la caja de texto");
    revisar((await pagina.getAttribute(".asistente-boton", "aria-expanded")) === "true", "la burbuja dice que está abierta (aria-expanded)");

    await pagina.fill("#asistente-pregunta", "  ¿Cuánto cuesta el buffet?  ");
    await pagina.keyboard.press("Enter");
    await pagina.waitForFunction(() => document.querySelectorAll(".asistente__globo--asistente:not(.asistente__escribiendo)").length === 2);
    revisar(JSON.stringify(enviados[0]) === JSON.stringify({ mensajes: [{ rol: "cliente", texto: "¿Cuánto cuesta el buffet?" }] }), "manda solo la pregunta, sin espacios ni el saludo");
    const g = await globos(pagina);
    revisar(g.at(-1).includes("<img"), "la respuesta se muestra como texto…");
    revisar(!(await pagina.evaluate(() => window.hackeado)) && !(await pagina.$(".asistente img[src='x']")), "…y no se ejecuta (protegido contra XSS)");
    revisar(!(await pagina.$("[data-asistente-sugerencias]")), "las sugerencias se quitan después de preguntar");

    await pagina.click(".asistente__sugerencia").catch(() => {});
    await pagina.fill("#asistente-pregunta", "¿Y para niños?");
    await pagina.keyboard.press("Enter");
    await pagina.waitForFunction(() => document.querySelectorAll(".asistente__globo--asistente:not(.asistente__escribiendo)").length === 3);
    revisar(enviados[1].mensajes.length === 3, "la segunda pregunta lleva la plática anterior");

    await pagina.keyboard.press("Escape");
    revisar(await pagina.$eval("#asistente", (p) => p.inert), "Escape cierra el panel");
    revisar((await pagina.evaluate(() => document.activeElement.className)) === "asistente-boton", "al cerrar, el foco regresa a la burbuja");
    revisar(errores.length === 0, "sin errores de JavaScript " + errores.join(" | "));
    await pagina.close();
  }

  console.log("\n2. Carta en celular: errores de Floot");
  {
    let vez = 0;
    const { pagina, errores, enviados } = await abrir(
      navegador,
      "carta.html",
      () => (++vez === 1 ? { status: 429, datos: { error: "muchas-preguntas" } } : { status: 503, datos: { error: "sin-creditos" } }),
      { width: 390, height: 844 },
    );
    revisar(await pagina.getByRole("button", { name: "Pregúntale al Güero" }).count() === 1, "aunque solo se vea el logo, el lector de pantalla dice «Pregúntale al Güero»");
    await pagina.click(".asistente-boton");
    await pagina.click(".asistente__sugerencia >> nth=0");
    await pagina.waitForFunction(() => document.querySelectorAll(".asistente__globo--asistente:not(.asistente__escribiendo)").length === 2);
    let g = await globos(pagina);
    revisar(g.at(-1).startsWith("Fueron muchas preguntas"), "429 → avisa que espere");
    revisar((await pagina.getAttribute(".asistente__globo--asistente:last-of-type a", "href")) === "https://wa.me/527712211301", "…y ofrece WhatsApp");

    await pagina.fill("#asistente-pregunta", "hola");
    await pagina.keyboard.press("Enter");
    await pagina.waitForFunction(() => document.querySelectorAll(".asistente__globo--asistente:not(.asistente__escribiendo)").length === 3);
    g = await globos(pagina);
    revisar(g.at(-1).startsWith("El asistente está descansando"), "sin créditos → mensaje amable");
    revisar(enviados[1].mensajes.length === 1, "la pregunta sin respuesta no se vuelve a mandar");
    const ancho = await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    revisar(ancho, "nada se sale de la pantalla a 390 px");
    revisar(errores.length === 0, "sin errores de JavaScript " + errores.join(" | "));
    await pagina.close();
  }

  console.log("\n3. En una mesa del restaurante (carta abierta con el QR)");
  {
    const { pagina, errores, enviados } = await abrir(
      navegador,
      "carta.html?sucursal=cubitos&mesa=4&codigo=7kq2m",
      () => ({ status: 503, datos: { error: "sin-creditos" } }),
      { width: 390, height: 844 },
    );
    await pagina.click(".asistente-boton");
    const sugeridas = await pagina.$$eval(".asistente__sugerencia", (b) => b.map((x) => x.textContent));
    revisar(!sugeridas.some((s) => /abren/.test(s)), `no sugiere preguntar el horario: ya estás ahí (${sugeridas.join(" ")})`);
    await pagina.fill("#asistente-pregunta", "¿Qué no pica?");
    await pagina.keyboard.press("Enter");
    await pagina.waitForFunction(() => document.querySelectorAll(".asistente__globo--asistente:not(.asistente__escribiendo)").length === 2);
    revisar(enviados[0].mesa === true, "la IA se entera de que preguntas desde tu mesa");
    const ultimo = (await globos(pagina)).at(-1);
    revisar(/mesero/.test(ultimo) && !/WhatsApp/.test(ultimo), `si la IA falla, manda con el mesero y no a WhatsApp («${ultimo}»)`);
    revisar(errores.length === 0, "sin errores de JavaScript " + errores.join(" | "));
    await pagina.close();
  }

  console.log("\nCelular acostado");
  {
    const { pagina } = await abrir(navegador, "carta.html", () => ({ status: 200, datos: {} }), { width: 844, height: 390 });
    const b = await pagina.locator(".asistente-boton").boundingBox();
    revisar(b.width <= 60, `el botón es un círculo chico: no tapa el texto (${Math.round(b.width)}px de ancho)`);
    await pagina.close();
  }

  await navegador.close();
  console.log(fallas ? `\n${fallas} revisión(es) fallaron` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
