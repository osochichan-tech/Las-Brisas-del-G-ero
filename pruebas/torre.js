/* =============================================================
   torre.js — La torre de mariscos se arma al bajar (secuencia de imágenes)

   Uso (con el servidor local corriendo en el puerto 8765):
     python3 -m http.server 8765        (en otra terminal)
     node pruebas/torre.js

   La escena es como un flipbook: 60 imágenes, y el scroll decide cuál se
   ve. Aquí revisamos que pase las hojas en orden, que el texto llegue
   junto con cada piso, y que quien no quiere movimiento (o cuida sus
   datos) reciba una sola foto en lugar de las 60.
   ============================================================= */

const { chromium } = require("playwright");

const BASE = "http://localhost:8765/";
const ULTIMO = 59;

let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

const proxy = process.env.HTTPS_PROXY
  ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" }
  : undefined;

async function abrir(navegador, opciones = {}, preparar) {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 }, ...opciones });
  const p = await ctx.newPage();
  const errores = [];
  const cuadros = new Set();   // qué cuadros se descargaron ("1000/07.webp")
  p.on("pageerror", (e) => errores.push(e.message));
  p.on("request", (r) => { const m = r.url().match(/img\/torre\/(\d+\/\d+\.webp)/); if (m) cuadros.add(m[1]); });
  if (preparar) await preparar(p);
  await p.goto(BASE + "index.html");
  await p.waitForLoadState("networkidle");
  return { ctx, p, errores, cuadros };
}

// Medidas de la escena: dónde empieza a quedarse pegada y dónde termina
const medidas = (p) => p.locator("[data-torre]").evaluate((t) => ({ inicio: t.offsetTop, fin: t.offsetTop + t.offsetHeight - innerHeight, alto: t.offsetHeight / innerHeight }));
const bajarA = async (p, y, espera = 900) => { await p.evaluate((y) => window.scrollTo(0, y), y); await p.waitForTimeout(espera); };
const cuadroDe = (p) => p.locator("[data-torre] canvas").evaluate((c) => Number(c.dataset.cuadro ?? -1));
// Opacidad de verdad: si el papá está transparente, el hijo también (aunque diga 1)
const opacidad = (l) => l.evaluate((e) => { let o = 1; for (let n = e; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o; });
const puesto = async (l) => await opacidad(l) > 0.98;
const seVe = async (l) => await puesto(l) && l.evaluate((e) => { const c = e.getBoundingClientRect(); return c.top >= 0 && c.bottom <= innerHeight; });

(async () => {
  const navegador = await chromium.launch({ proxy });

  console.log("1. Lo que dice la escena (se lee aunque nada se mueva)");
  let { ctx, p, errores, cuadros } = await abrir(navegador);
  const torre = p.locator("[data-torre]");
  if (await torre.count() === 0) { revisar(false, "   existe la escena [data-torre]"); await navegador.close(); process.exit(1); }
  revisar((await torre.locator("h2").textContent()).replace(/\s+/g, " ").trim() === "Torre de mariscos", "   el título es «Torre de mariscos»");
  revisar((await torre.locator(".precio").textContent()).trim() === "$260", "   el precio es el de la carta: $260");
  revisar((await torre.locator("img").getAttribute("alt")).length > 10, "   la foto tiene texto alternativo");
  revisar(await torre.locator("canvas").getAttribute("aria-hidden") === "true", "   el lienzo es adorno para el lector de pantalla (la foto ya lo describe)");
  revisar(/IA/.test(await torre.locator("[data-nota]").textContent()), "   avisa qué se hizo con IA");
  revisar(await torre.locator('a[href="carta.html#entradas"]').count() === 1, "   enlace a la carta");
  revisar(await p.evaluate(() => { const t = document.querySelector("[data-torre]"); return t.previousElementSibling.matches("[data-portada]") && Boolean(t.compareDocumentPosition(document.querySelector("#lo-mas-destacado")) & 4); }), "   va justo después de la portada y antes de «Lo más destacado»");

  console.log("2. Al bajar, la torre se arma");
  const m = await medidas(p);
  revisar(m.alto > 2.2, `   hay suficiente recorrido para ver los cuadros (${m.alto.toFixed(1)} pantallas)`);
  await bajarA(p, m.inicio - 400);
  await p.waitForFunction(() => performance.getEntriesByType("resource").filter((r) => /img\/torre\//.test(r.name)).length >= 60, null, { timeout: 20000 }).catch(() => {});
  revisar([...cuadros].filter((c) => c.startsWith("1000/")).length === 60 && ![...cuadros].some((c) => c.startsWith("640/")), `   en computadora baja los 60 cuadros grandes (${cuadros.size})`);
  revisar(await cuadroDe(p) <= 1, `   al principio, el plato vacío (cuadro ${await cuadroDe(p)})`);
  const linea = (texto) => torre.locator("h2 span", { hasText: texto });
  const boton = torre.locator("[data-agregar-favorito]");
  revisar(!(await puesto(linea("mariscos"))) && !(await puesto(boton)), "   y todavía sin título ni botón");
  const vistos = [];
  let ordenTitulo = "";
  for (let i = 0; i <= 12; i++) {
    await bajarA(p, m.inicio + (m.fin - m.inicio) * i / 12, 650);
    vistos.push(await cuadroDe(p));
    if (!ordenTitulo.includes("mariscos") && await puesto(linea("mariscos"))) ordenTitulo += "mariscos ";
    if (!ordenTitulo.includes("Torre") && await puesto(linea("Torre"))) ordenTitulo += "Torre ";
  }
  revisar(vistos.every((v, i) => i === 0 || v >= vistos[i - 1]) && new Set(vistos).size >= 9, `   los cuadros avanzan en orden (${vistos.join(" ")})`);
  revisar(vistos.at(-1) === ULTIMO, `   al final, la torre completa (cuadro ${vistos.at(-1)})`);
  revisar(ordenTitulo.trim() === "mariscos Torre", `   el título se arma desde abajo, como la torre (${ordenTitulo.trim()})`);
  const pintado = await torre.locator("canvas").evaluate((c) => c.getContext("2d").getImageData(c.width / 2, c.height * 0.7, 1, 1).data[3]);
  revisar(pintado === 255, `   el lienzo de verdad tiene la imagen dibujada (opacidad ${pintado})`);
  revisar(await seVe(boton) && await seVe(torre.locator("h2")) && await seVe(torre.locator(".precio")), "   título, precio y botón quedan a la vista");
  await boton.click();
  await torre.locator(".boton--agregado").waitFor({ timeout: 8000 }).catch(() => {});
  const pedido = await p.evaluate(() => JSON.parse(localStorage.getItem("brisas-pedido"))?.lineas[0]);
  revisar(pedido?.nombre === "Entradas · Torre de mariscos" && pedido?.precio === 260, `   «+ Agregar» la mete al pedido («${pedido?.nombre}» $${pedido?.precio})`);

  console.log("3. De regreso y con teclado");
  await bajarA(p, m.inicio - 400, 1200);
  revisar(await cuadroDe(p) <= 1 && !(await puesto(linea("Torre"))), `   al subir se desarma (cuadro ${await cuadroDe(p)})`);
  await bajarA(p, 0, 700);
  await p.locator("[data-portada] a").last().focus();
  await p.keyboard.press("Tab");
  for (let i = 0; i < 20 && !(await seVe(boton)); i++) await p.waitForTimeout(200);   // hasta 4 s: la escena corre, no brinca
  revisar(await boton.evaluate((b) => b === document.activeElement) && await seVe(boton), "   si llegas al botón con Tab, la escena se adelanta hasta donde se ve");
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  console.log("4. En el celular");
  ({ ctx, p, errores, cuadros } = await abrir(navegador, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }));
  const mc = await medidas(p);
  await bajarA(p, mc.fin, 1500);
  await p.waitForFunction(() => performance.getEntriesByType("resource").filter((r) => /img\/torre\//.test(r.name)).length >= 60, null, { timeout: 20000 }).catch(() => {});
  revisar([...cuadros].filter((c) => c.startsWith("640/")).length === 60 && ![...cuadros].some((c) => c.startsWith("1000/")), `   baja los 60 cuadros chicos, no los grandes (${cuadros.size})`);
  revisar(await cuadroDe(p) === ULTIMO && await seVe(p.locator("[data-torre] [data-agregar-favorito]")), "   al final se ven la torre y el botón");
  revisar(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, "   nada se sale de lado");
  await ctx.close();

  console.log("5. Si un cuadro no llega");
  ({ ctx, p, errores, cuadros } = await abrir(navegador, {}, (x) => x.route(/torre\/1000\/(2\d|3\d)\.webp/, (r) => r.abort())));
  const mf = await medidas(p);
  await bajarA(p, mf.fin, 1200);
  await bajarA(p, mf.inicio + (mf.fin - mf.inicio) * 0.4, 1200);
  const vecino = await cuadroDe(p);
  revisar(vecino === 19 || vecino === 40, `   usa el más cercano que sí llegó (${vecino})`);
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  console.log("6. Una sola foto para quien no quiere (o no puede) ver la secuencia");
  const CASOS = [
    ["con «reducir movimiento»", { reducedMotion: "reduce" }, undefined],
    ["con ahorro de datos", {}, (x) => x.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true, effectiveType: "4g" } }))],
    ["con internet lento (3g)", {}, (x) => x.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: false, effectiveType: "3g" } }))],
  ];
  for (const [caso, opciones, preparar] of CASOS) {
    ({ ctx, p, errores, cuadros } = await abrir(navegador, opciones, preparar));
    const mq = await medidas(p);
    await bajarA(p, mq.inicio, 800);
    const foto = p.locator("[data-torre] img");
    revisar(cuadros.size === 1, `   ${caso}: baja 1 imagen, no 60 (${cuadros.size})`);
    revisar(await foto.evaluate((i) => i.complete && i.naturalWidth > 0 && getComputedStyle(i).opacity === "1") && await puesto(p.locator("[data-torre] h2")), `   ${caso}: se ven la torre terminada y su texto`);
    revisar(mq.alto <= 1.6, `   ${caso}: no hay que bajar de más (${mq.alto.toFixed(1)} pantallas)`);
    await ctx.close();
  }

  console.log("7. Al bajar, el avance nunca da un brinco para atrás");
  // requestAnimationFrame dice cuándo EMPEZÓ el cuadro, que puede ser unos
  // milisegundos antes que performance.now(). Aquí lo atrasamos a propósito.
  ({ ctx, p } = await abrir(navegador, {}, (x) => x.addInitScript(() => {
    const original = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (funcion) => original((t) => funcion(t - 40));
  })));
  const avances = await p.evaluate(async () => {
    const { avanceDeEscena } = await import("/js/efectos.js");
    const seccion = document.querySelector("[data-torre]");
    const vistos = [];
    avanceDeEscena(seccion, (avance) => vistos.push(avance));
    window.scrollTo(0, seccion.offsetTop + 600);
    await new Promise((listo) => setTimeout(listo, 700));
    return vistos;
  });
  const minimo = Math.min(...avances);
  revisar(avances.length > 5 && minimo >= 0 && avances.every((a, i) => i === 0 || a >= avances[i - 1]), `   siempre hacia adelante (${avances.length} cuadros, el menor ${minimo.toFixed(2)})`);
  await ctx.close();

  await navegador.close();
  console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
