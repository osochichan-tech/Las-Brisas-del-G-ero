/* =============================================================
   carta-secciones.js — Cintas, pinturas, llaves y precios de la carta

   Uso (con el servidor local corriendo en el puerto 8765):
     node pruebas/carta-secciones.js

   Lo bonito se juzga con capturas. Aquí se revisa lo que podría romperse
   sin que nadie lo note: que una pintura no tape letras, que cada precio
   quede debajo de su tamaño y que tocar "A la mantequilla" pida justo eso.
   ============================================================= */

const { chromium } = require("playwright");

const URL_CARTA = "http://localhost:8765/carta.html";
let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

async function abrir(navegador, width, height = 844) {
  const ctx = await navegador.newContext({ viewport: { width, height }, hasTouch: width < 900, isMobile: width < 900, reducedMotion: "reduce" });
  ctx.setDefaultTimeout(5000);
  const p = await ctx.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));
  await p.addInitScript(() => {
    // Cuánto "brinca" la página mientras carga (Layout Shift). Lo mide el propio navegador
    window.brincos = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.brincos += e.value; }).observe({ type: "layout-shift", buffered: true });
  });
  await p.route("**/*.supabase.co/**", (r) => r.abort());
  await p.goto(URL_CARTA);
  await p.waitForSelector("[data-carta][data-origen]", { timeout: 15000 });
  await p.evaluate(() => document.fonts.ready);
  return { ctx, p, errores };
}

// Baja toda la carta para que carguen las pinturas (son "lazy")
const recorrer = (p) => p.evaluate(async () => {
  for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
  await Promise.all([...document.querySelectorAll(".categoria img")].map((i) => { i.loading = "eager"; return i.decode().catch(() => {}); }));
});

/* Corre en la página: qué letras quedan debajo de una pintura o de una foto */
function letrasTapadas() {
  // La caja de una foto es más ancha que la foto (object-fit: contain). Aquí se saca
  // dónde quedó dibujada de verdad: pegada abajo a la derecha, sin deformarse.
  const dibujada = (i) => {
    const caja = i.getBoundingClientRect();
    if (getComputedStyle(i).objectFit !== "contain") return caja;
    const escala = Math.min(caja.width / i.naturalWidth, caja.height / i.naturalHeight);
    return new DOMRect(caja.right - i.naturalWidth * escala, caja.bottom - i.naturalHeight * escala, i.naturalWidth * escala, i.naturalHeight * escala);
  };
  const cajas = (nodo) => { const r = document.createRange(); r.selectNodeContents(nodo); return [...r.getClientRects()]; };
  const encimadas = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const malas = [];
  for (const seccion of document.querySelectorAll(".categoria")) {
    const dibujos = [...seccion.querySelectorAll("img")].map(dibujada);
    const textos = seccion.querySelectorAll("h2, .categoria__nota, .categoria__tamanos span, .renglon__abrir, .renglon__detalle, .renglon__precio, .renglon__agregar svg");
    for (const t of textos) {
      if (cajas(t).some((c) => c.width > 1 && dibujos.some((d) => encimadas(c, d)))) malas.push(`${seccion.id}: ${t.textContent.trim().slice(0, 24) || "+"}`);
    }
  }
  return malas;
}

const renglonDe = (p, categoria, preparacion) => p.locator(`#${categoria} .renglon`).filter({ has: p.getByRole("button", { name: preparacion, exact: true }) });
const hoja = (p) => p.locator("[data-hoja-platillo]");

(async () => {
  const navegador = await chromium.launch();

  console.log("1. Cada sección con su pintura");
  await Promise.all([390, 360, 320, 667, 768, 1366].map(async (ancho) => {
    const { ctx, p, errores } = await abrir(navegador, ancho);
    await recorrer(p);
    const m = await p.evaluate(() => {
      const secciones = [...document.querySelectorAll(".categoria")];
      const pinturas = secciones.map((s) => s.querySelector(".categoria__pintura"));
      return {
        secciones: secciones.length,
        cargadas: pinturas.filter((i) => i && i.complete && i.naturalWidth > 0).length,
        deAdorno: pinturas.every((i) => i && i.getAttribute("alt") === ""),
        seSale: document.documentElement.scrollWidth - innerWidth,
        brincos: window.brincos,
      };
    });
    revisar(m.cargadas === m.secciones && m.secciones === 26, `   ${ancho}px: ${m.cargadas} pinturas de ${m.secciones} secciones`);
    revisar(m.deAdorno, `   ${ancho}px: el lector de pantalla no las lee (el título ya dice qué es)`);
    const tapadas = await p.evaluate(letrasTapadas);
    revisar(tapadas.length === 0, `   ${ancho}px: ninguna tapa letras ni precios (${tapadas.slice(0, 5).join(" | ") || "ninguna"})`);
    revisar(m.seSale <= 0, `   ${ancho}px: nada se sale de lado`);
    revisar(m.brincos < 0.02, `   ${ancho}px: al cargar no brinca la página (${m.brincos.toFixed(3)})`);
    revisar(errores.length === 0, `   ${ancho}px: sin errores de JavaScript ${errores.join(" | ")}`);
    await ctx.close();
  }));

  console.log("2. La llave: varias preparaciones, un precio (como en la carta impresa)");
  const { ctx, p, errores } = await abrir(navegador, 390);
  const llave = renglonDe(p, "camarones", "A la mantequilla");
  const nombres = await llave.getByRole("button").evaluateAll((bs) => bs.filter((b) => !b.dataset.agregarPlatillo && b.className.includes("abrir")).map((b) => b.textContent));
  revisar(nombres.join() === "A la diabla,A las brisas,Al mojo de ajo,A la mantequilla,A la veracruzana,A la maggie", `   camarones: ${nombres.length} preparaciones, cada una en su renglón`);
  revisar(await llave.locator(".renglon__precio").count() === 1 && await llave.locator("[data-agregar-platillo]").count() === 1, "   con un solo precio y un solo «+»");
  const llaves = await p.locator(".renglon__llave").count();
  revisar(llaves === 8, `   llaves en toda la carta: ${llaves} (camarones 2, pulpos 2, salmón, atún, aguas y malteadas)`);
  revisar(await p.locator("#entradas").getByRole("button", { name: "Tostada de calamar, abulón, surimi o camarón", exact: true }).count() === 1, "   lo que no se entiende solo («Calamar») sigue en un renglón: «Tostada de calamar, …»");

  await p.locator("#camarones").getByRole("button", { name: "A la mantequilla", exact: true }).tap();
  await p.waitForTimeout(350);
  const cuales = hoja(p).getByRole("group", { name: "¿Cuál quieres?" });
  revisar((await hoja(p).locator("[data-titulo-platillo]").textContent()) === "Camarones", "   tocar «A la mantequilla» abre la hoja de Camarones");
  revisar(await cuales.getByRole("radio", { name: "A la mantequilla" }).isChecked(), "   con esa preparación ya escogida");
  await hoja(p).locator("[data-confirmar-platillo]").tap();
  await p.waitForTimeout(350);
  const pedido = await p.evaluate(() => JSON.parse(localStorage.getItem("brisas-pedido")).lineas.map((l) => `${l.cantidad} ${l.nombre} $${l.precio}`).join());
  revisar(pedido === "1 Camarones · A la mantequilla $185", `   y se agrega de una vez: «${pedido}»`);
  revisar(await p.evaluate(() => document.activeElement.textContent) === "A la mantequilla", "   el foco regresa a la preparación que tocaste");
  await llave.locator("[data-agregar-platillo]").tap();
  await p.waitForTimeout(350);
  revisar(await cuales.getByRole("radio", { checked: true }).count() === 0, "   con el «+» no se elige ninguna por ti (una pica)");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(300);

  console.log("3. Buscar dentro de una llave");
  await p.locator("[data-abrir-buscador]").tap();
  await p.locator("[data-buscar]").fill("mantequilla");
  await p.waitForTimeout(400);
  const marcas = await p.locator("#camarones .renglon:visible mark").allTextContents();
  revisar(marcas.join() === "mantequilla", `   marca solo la preparación que buscas (${marcas.join()})`);
  revisar(await llave.isVisible() && await p.locator("#camarones .renglon:visible").count() === 1, "   y deja ver la llave completa, sin los demás platillos");
  await p.locator("[data-cerrar-buscador]").tap();
  revisar(await p.locator(".renglon mark").count() === 0, "   al cerrar no quedan marcas");
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  console.log("4. Precios debajo de su tamaño");
  await Promise.all([[390, 844], [360, 740], [1366, 800]].map(async ([ancho, alto]) => {
    const v = await abrir(navegador, ancho, alto);
    const m = await v.p.evaluate(() => {
      const centroX = (e) => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; };
      const centroY = (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; };
      return ["cocteles", "aguas"].map((id) => {
        const s = document.getElementById(id);
        const titulos = [...s.querySelectorAll(".categoria__tamanos span")].map(centroX);
        const filas = [...s.querySelectorAll(".renglon")].map((f) => ({
          nombre: f.querySelector(".renglon__abrir").textContent,
          precios: [...f.querySelectorAll(".renglon__precio")].map(centroX),
          juntos: Math.abs(centroY(f.querySelector(".renglon__texto")) - centroY(f.querySelector(".renglon__precio"))) < 12,
        }));
        return { id, titulos, chuecos: filas.filter((f) => f.precios.some((x, i) => Math.abs(x - titulos[i]) > 1)).map((f) => f.nombre), separados: filas.filter((f) => !f.juntos).map((f) => f.nombre) };
      });
    });
    for (const s of m) {
      revisar(s.chuecos.length === 0, `   ${ancho}px, ${s.id}: cada precio bajo su tamaño (${s.chuecos.join(", ") || "todos"})`);
      revisar(s.separados.length === 0, `   ${ancho}px, ${s.id}: el nombre y sus precios en la misma línea (${s.separados.join(", ") || "todos"})`);
    }
    await v.ctx.close();
  }));

  await navegador.close();
  console.log(fallas ? `\n${fallas} cosa(s) por corregir` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
