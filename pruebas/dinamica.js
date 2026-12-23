/* =============================================================
   dinamica.js — Las animaciones del inicio y "+ Agregar"

   Uso (con el servidor local corriendo en el puerto 8765):
     python3 -m http.server 8765        (en otra terminal)
     node pruebas/dinamica.js

   No mide "qué tan bonito se ve" (eso se revisa con capturas): revisa
   que cada efecto haga lo que promete, que nada quede escondido, y que
   con "reducir movimiento" todo se quede quieto.
   ============================================================= */

const { chromium } = require("playwright");

const BASE = "http://localhost:8765/";
const SUPABASE = "**/*.supabase.co/**";

let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

const proxy = process.env.HTTPS_PROXY
  ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" }
  : undefined;

async function abrirInicio(navegador, opciones = {}, prepararRutas) {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 }, ...opciones });
  const p = await ctx.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));
  if (prepararRutas) await prepararRutas(p);
  await p.goto(BASE + "index.html");
  await p.waitForLoadState("networkidle");
  return { ctx, p, errores };
}

const bajarA = (p, y) => p.evaluate((y) => window.scrollTo(0, y), y);
const bajarHasta = (p, selector) => p.locator(selector).first().evaluate((e) => e.scrollIntoView({ block: "center" }));

(async () => {
  const navegador = await chromium.launch({ proxy });
  let { ctx, p, errores } = await abrirInicio(navegador);

  console.log("1. Portada: la pintura por capas");
  const titulo = await p.locator("h1").evaluate((h) => h.textContent.replace(/\s+/g, " ").trim());
  revisar(titulo === "Mariscos frescos que saben a casa", `   el título se sigue leyendo completo ("${titulo}")`);
  revisar(await p.getByRole("img", { name: "Bienvenidos", exact: true }).count() === 1, "   «Bienvenidos» es un dibujo con nombre (lo dicen los lectores de pantalla)");
  const CAPAS = ["cielo", "nube-a", "nube-b", "nube-c", "nube-d", "ola-fondo", "pez", "ola-media", "ola-frente"];
  const capas = await p.locator("[data-capa]").evaluateAll((cs) => cs.map((c) => c.dataset.capa));
  revisar(capas.join() === CAPAS.join(), `   la pintura va en ${CAPAS.length} capas, de atrás hacia adelante (${capas.join(", ")})`);
  revisar(await p.locator("[data-capa] img").evaluateAll((is) => is.length > 0 && is.every((i) => i.complete && i.naturalWidth > 0)), "   todas las capas cargan");
  revisar(await p.locator("[data-capa]").evaluateAll((cs) => cs.every((c) => c.closest("[aria-hidden='true']"))), "   la pintura es adorno: oculta a los lectores de pantalla");
  revisar(await p.locator(".burbujas, .rayos, .foco-portada").count() === 0, "   sin adornos de plantilla (burbujas, rayos, luz)");
  await p.waitForTimeout(1800);
  const numeros = await p.locator(".portada__confianza [data-contar]").allTextContents();
  revisar(numeros.join(" ") === "4.3 378", `   los números terminan en 4.3 y 378 (${numeros.join(" ")})`);

  console.log("2. Al bajar: el pez se clava y la ola tapa el título");
  // Lee cuánto se movió una capa: f = píxeles hacia abajo, giro en grados
  const capa = (nombre) => p.locator(`[data-capa="${nombre}"]`).evaluate((e) => {
    const m = new DOMMatrix(getComputedStyle(e).transform);
    return { y: Math.round(m.f), giro: Math.round(Math.atan2(m.b, m.a) * 180 / Math.PI), arriba: Math.round(e.getBoundingClientRect().top) };
  });
  const arribaDe = (selector) => p.locator(selector).evaluate((e) => Math.round(e.getBoundingClientRect().top));
  const olaAntes = await capa("ola-frente");
  revisar(olaAntes.arriba > await arribaDe(".portada .boton"), `   al principio la ola del frente está debajo del botón (${olaAntes.arriba}px)`);
  const fin = await p.locator("[data-portada]").evaluate((e) => e.offsetTop + e.offsetHeight - innerHeight);
  revisar(fin > 300, `   la escena se queda fija un rato mientras bajas (${fin}px)`);
  await bajarA(p, fin / 2);
  await p.waitForTimeout(900);
  const pezMedio = await capa("pez");
  revisar(pezMedio.y > 100 && pezMedio.giro < -10, `   a la mitad, el pez va cayendo de cabeza (${pezMedio.y}px, ${pezMedio.giro}°)`);
  await bajarA(p, fin);
  await p.waitForTimeout(900);
  const olaFin = await capa("ola-frente");
  revisar(olaFin.arriba <= 0, `   al final, la ola cubre toda la pantalla (su cresta quedó en ${olaFin.arriba}px)`);
  await bajarA(p, 0);
  await p.waitForTimeout(900);
  const pezVuelta = await capa("pez");
  revisar(Math.abs(pezVuelta.y) <= 1 && pezVuelta.giro === 0, `   al volver arriba, el pez regresa a su lugar (${pezVuelta.y}px, ${pezVuelta.giro}°)`);

  const progreso0 = await p.locator(".progreso").evaluate((b) => getComputedStyle(b).transform);
  const alto = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  await bajarA(p, alto / 2);
  await p.waitForTimeout(250);
  const escala = await p.locator(".progreso").evaluate((b) => new DOMMatrix(getComputedStyle(b).transform).a);
  revisar(Math.abs(escala - 0.5) < 0.05, `   barra de progreso a la mitad (${escala.toFixed(2)}, antes ${progreso0})`);
  revisar(await p.locator(".encabezado").evaluate((e) => e.classList.contains("encabezado--solido")), "   el menú se vuelve sólido");
  revisar(await p.locator(".cinta[aria-hidden='true'] .cinta__pista span").count() >= 8, "   cinta de palabras (decorativa, oculta al lector)");

  console.log("3. Buffet");
  const buffetTexto = (await p.locator(".buffet").textContent()).replace(/\s+/g, " ").trim();
  revisar(buffetTexto.includes("Buffet de mariscos") && buffetTexto.includes("$295 por persona"), `   precio del buffet: $295 por persona («${buffetTexto.slice(0, 60)}…»)`);
  revisar(await p.locator(".buffet").evaluate((b) => getComputedStyle(b).clipPath === "none"), "   el buffet se ve completo (ya no se abre como portal)");

  console.log("4. Nada se queda escondido");
  for (let y = 0; y <= alto + 800; y += 500) { await bajarA(p, y); await p.waitForTimeout(60); }
  await p.waitForTimeout(1000);
  const ocultos = await p.evaluate(() => [...document.querySelectorAll("[data-entrada]")]
    .filter((e) => parseFloat(getComputedStyle(e).opacity) < 0.99).length);
  revisar(ocultos === 0, `   todo apareció al bajar (${ocultos} sin aparecer)`);
  const score = await p.locator(".calificacion__numero").textContent();
  revisar(score.trim() === "4.3", `   la calificación de reseñas cuenta hasta 4.3 (${score.trim()})`);
  const fab = p.locator("a.whatsapp-flotante");
  revisar(await fab.count() === 1 && (await fab.getAttribute("href")).startsWith("https://wa.me/527712211301") && Boolean(await fab.getAttribute("aria-label")), "   botón flotante de WhatsApp con nombre");
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  console.log("5. Lo más destacado: el plato llega servido (como en el video)");
  ({ ctx, p, errores } = await abrirInicio(navegador));
  const seccion = p.locator("#lo-mas-destacado");
  revisar((await seccion.locator("h2").textContent()).replace(/\s+/g, " ").trim() === "Lo más destacado", "   el título dice «Lo más destacado»");
  const platos = seccion.locator(".servir__plato");
  revisar(await platos.count() === 2, `   dos platos servidos: la torre y las tostadas (${await platos.count()})`);
  revisar(await platos.evaluateAll((imgs) => imgs.every((i) => i.alt.trim().length > 10 && i.srcset && i.sizes)), "   cada plato tiene texto alternativo y varios tamaños (srcset)");
  revisar(/IA/.test(await seccion.locator(".servir__nota").textContent()), "   avisa que las manos se hicieron con IA");
  const opciones = seccion.locator("[data-elegir]");
  revisar((await seccion.locator(".servir__nombre").allTextContents()).join("|") === "Tostadas de atún rasurado|Torre de mariscos", "   lista: Tostadas de atún rasurado y Torre de mariscos");
  revisar(await seccion.locator(".precio").allTextContents().then((t) => t.join("|")) === "$215|$260", "   precios como en la carta: $215 y $260");
  const conFlecha = await p.evaluate(() => [...document.querySelectorAll("a, button")].filter((e) => e.textContent.includes("→")).length);
  revisar(conFlecha === 0, `   ningún botón ni enlace lleva flechita (${conFlecha})`);
  const torrePlato = seccion.locator('.servir__plato[data-plato="torre"]');
  const tostadasPlato = seccion.locator('.servir__plato[data-plato="tostadas"]');
  const activo = (l) => l.evaluate((e) => e.classList.contains("servir__plato--activo"));
  await bajarA(p, 0);
  await p.waitForTimeout(200);
  revisar(!(await activo(torrePlato)) && !(await activo(tostadasPlato)), "   antes de llegar, la mesa está vacía");
  await bajarHasta(p, ".servir__mesa");
  await p.waitForTimeout(1400);
  revisar(await activo(tostadasPlato) && await opciones.first().getAttribute("aria-pressed") === "true", "   al llegar, sirven las tostadas (la torre se acaba de armar arriba)");
  revisar(await platos.evaluateAll((imgs) => imgs.every((i) => i.complete && i.naturalWidth > 0)), "   las fotos cargan");
  await opciones.nth(1).click();
  await p.waitForTimeout(1700);
  revisar(await activo(torrePlato) && !(await activo(tostadasPlato)), "   al elegir la torre, las tostadas se van y llega la torre");
  revisar(await opciones.nth(1).getAttribute("aria-pressed") === "true" && await opciones.first().getAttribute("aria-pressed") === "false", "   el botón elegido queda marcado (aria-pressed)");
  revisar(await tostadasPlato.evaluate((i) => getComputedStyle(i).opacity) === "0", "   las tostadas ya no se ven");
  await opciones.first().hover();
  await p.waitForTimeout(1700);
  revisar(await activo(tostadasPlato), "   con el mouse basta pasar encima para cambiar (como en el video)");
  const mesa = seccion.locator(".servir__mesa");
  const caja = await mesa.boundingBox();
  await p.mouse.move(caja.x + caja.width * 0.9, caja.y + caja.height * 0.2, { steps: 4 });
  await p.waitForTimeout(400);
  revisar(parseFloat(await mesa.evaluate((t) => t.style.getPropertyValue("--ry"))) > 2, "   la mesa se inclina hacia el mouse (3D)");
  await p.getByRole("button", { name: "Agregar Tostadas de atún rasurado" }).click();
  await p.locator('[data-agregar-favorito][data-platillo="Tostadas de atún rasurado"].boton--agregado').waitFor({ timeout: 8000 }).catch(() => {});
  const lineaTostadas = await p.evaluate(() => JSON.parse(localStorage.getItem("brisas-pedido"))?.lineas[0]);
  revisar(lineaTostadas?.nombre === "Atún · Tostadas de atún rasurado" && lineaTostadas?.precio === 215, `   las tostadas entran al pedido («${lineaTostadas?.nombre}» $${lineaTostadas?.precio})`);
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  console.log("5b. «+ Agregar» la torre de mariscos");
  ({ ctx, p, errores } = await abrirInicio(navegador, { viewport: { width: 390, height: 844 } }));
  const anchoDeMas = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  revisar(anchoDeMas <= 0, `   en el celular nada se sale de lado (${anchoDeMas}px)`);
  // (la escena de la torre tiene su propio botón: ese se revisa en torre.js)
  const agregarTorre = p.locator("#lo-mas-destacado").getByRole("button", { name: "Agregar Torre de mariscos" });
  revisar(await agregarTorre.count() === 1, "   la torre tiene su botón «+ Agregar»");
  // Esperamos a que termine la entrada de la sección (sube 40px en 0.8 s):
  // si no, el clic cae donde estaba el botón un instante antes
  await agregarTorre.scrollIntoViewIfNeeded();
  await p.waitForTimeout(1200);
  await agregarTorre.click();
  // La primera vez se descarga la carta (Supabase o el respaldo): esperamos a que termine
  await p.locator("#lo-mas-destacado .boton--agregado").waitFor({ timeout: 8000 }).catch(() => {});
  // Al cambiar el texto también cambia el nombre accesible: lo buscamos por su atributo
  const torreDespues = p.locator('#lo-mas-destacado [data-platillo="Torre de mariscos"]');
  revisar((await torreDespues.textContent()).includes("Agregado"), "   cambia a «✓ Agregado»");
  await torreDespues.click();
  const lineas = await p.evaluate(() => JSON.parse(localStorage.getItem("brisas-pedido")).lineas);
  revisar(lineas.length === 1 && lineas[0]?.nombre === "Entradas · Torre de mariscos" && lineas[0]?.precio === 260, `   entra al pedido como en la carta («${lineas[0]?.nombre}» $${lineas[0]?.precio})`);
  const barra = p.locator("[data-barra-pedido]");
  await barra.waitFor({ state: "visible" });
  revisar((await p.locator("[data-barra-cuenta]").textContent()) === "2 platillos · $520", "   la barra del pedido también aparece en el inicio");
  // En el celular el botón se esconde al bajar (para no tapar los «+»):
  // subimos un poco para que regrese y entonces revisamos dónde quedó
  const yAhora = await p.evaluate(() => scrollY);
  for (let y = yAhora; y >= yAhora - 300; y -= 100) { await bajarA(p, y); await p.waitForTimeout(40); }
  await p.waitForTimeout(500);
  revisar(await p.locator("a.whatsapp-flotante").evaluate((f) => getComputedStyle(f).visibility === "visible"), "   al subir, el WhatsApp flotante regresa");
  const fabArriba = await p.evaluate(() => document.querySelector(".whatsapp-flotante").getBoundingClientRect().bottom <= document.querySelector("[data-barra-pedido]").getBoundingClientRect().top);
  revisar(fabArriba, "   el WhatsApp flotante se sube para no encimarse con la barra");
  await barra.click();
  await p.waitForURL(/carta\.html/);
  await p.locator("[data-dialogo-pedido]").waitFor({ state: "visible", timeout: 15000 });
  revisar(await p.locator("[data-dialogo-pedido] [data-linea]").count() === 1, "   la barra lleva a la carta con «Tu pedido» abierto");
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  console.log("6. «+ Agregar» con Supabase caído");
  ({ ctx, p, errores } = await abrirInicio(navegador, {}, (x) => x.route(SUPABASE, (r) => r.abort())));
  const agregarTorreSinRed = p.locator("#lo-mas-destacado").getByRole("button", { name: "Agregar Torre de mariscos" });
  await agregarTorreSinRed.scrollIntoViewIfNeeded();
  await p.waitForTimeout(1200);
  await agregarTorreSinRed.click();
  await p.locator("[data-agregar-favorito].boton--agregado").first().waitFor({ timeout: 8000 }).catch(() => {});
  const clave = await p.evaluate(() => JSON.parse(localStorage.getItem("brisas-pedido"))?.lineas[0]?.clave);
  revisar(clave === "nombre:entradas/Torre de mariscos|", `   usa el respaldo (${clave})`);
  await ctx.close();

  console.log("7. Con «reducir movimiento»");
  ({ ctx, p, errores } = await abrirInicio(navegador, { reducedMotion: "reduce" }));
  const platoQuieto = p.locator('.servir__plato[data-plato="tostadas"]');
  revisar(await platoQuieto.evaluate((i) => i.classList.contains("servir__plato--activo") && getComputedStyle(i).transform === "none"), "   las tostadas ya están servidas, sin viaje");
  await bajarA(p, 400);
  await p.waitForTimeout(200);
  revisar(await p.locator("[data-capa]").evaluateAll((cs) => cs.every((c) => !c.style.transform && getComputedStyle(c.querySelector("img")).animationName === "none")), "   la pintura se queda quieta (ni saltos, ni olas)");
  revisar(await p.locator("[data-portada]").evaluate((e) => e.offsetHeight <= innerHeight + 1), "   y la portada mide una pantalla: no hay que bajar de más");
  const pista = await p.locator(".cinta__pista").evaluate((c) => getComputedStyle(c).animationName);
  revisar(pista === "none", `   la cinta no se mueve (${pista})`);
  const anillo = await p.locator(".whatsapp-flotante").evaluate((a) => getComputedStyle(a, "::before").animationName);
  revisar(anillo === "none", `   el WhatsApp flotante no pulsa (${anillo})`);
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  await navegador.close();
  console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
