/* =============================================================
   pedido.js — Pedir desde la carta (en un navegador de verdad)

   Uso (con el servidor local corriendo en el puerto 8765):
     python3 -m http.server 8765        (en otra terminal)
     node pruebas/pedido.js

   Revisa lo que ve y toca el cliente: el botón "+", la ventana de
   tamaño, la barra de abajo y que el pedido se guarde al recargar.
   ============================================================= */

const { chromium } = require("playwright");

const URL_CARTA = "http://localhost:8765/carta.html";
const SUPABASE = "**/*.supabase.co/**";

let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

const proxy = process.env.HTTPS_PROXY
  ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" }
  : undefined;

// Busca el "+" de un platillo dentro de su categoría (#cocteles, #entradas...)
const mas = (pagina, categoria, nombre) =>
  pagina.locator(`#${categoria}`).getByRole("button", { name: new RegExp(`^Agregar ${nombre},`) });

async function abrir(contexto, prepararRutas) {
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on("pageerror", (e) => errores.push(e.message));
  if (prepararRutas) await prepararRutas(pagina);
  await pagina.goto(URL_CARTA);
  await pagina.waitForSelector("[data-carta][data-origen]", { timeout: 15000 });
  return { pagina, errores };
}

const textoBarra = (p) => p.locator("[data-barra-cuenta]").textContent();

(async () => {
  const navegador = await chromium.launch({ proxy });
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const { pagina: p, errores } = await abrir(contexto);

  console.log("1. Botones para agregar");
  const botones = await p.locator("[data-agregar-platillo]").count();
  const renglones = await p.locator(".renglon").count();
  revisar(botones === 150 && renglones === 150, `   un "+" por platillo (${botones} de ${renglones})`);
  const nombre = await mas(p, "entradas", "Empanada de camarón").getAttribute("aria-label");
  revisar(nombre === "Agregar Empanada de camarón, Entradas", `   nombre accesible: "${nombre}"`);
  const tamanoBoton = await mas(p, "entradas", "Empanada de camarón").evaluate((b) => {
    const r = b.getBoundingClientRect();
    const a = getComputedStyle(b, "::before");
    return { ancho: r.width, alto: r.height, extra: parseFloat(a.inset) || 0 };
  });
  revisar(tamanoBoton.ancho + 2 * Math.abs(tamanoBoton.extra) >= 44, `   área para el dedo ≥ 44 px (${tamanoBoton.ancho} + ${2 * Math.abs(tamanoBoton.extra)})`);
  revisar(await p.locator("[data-barra-pedido]").isHidden(), "   sin pedido, la barra está oculta");

  console.log("2. Un solo precio: se agrega directo");
  await mas(p, "entradas", "Empanada de camarón").click();
  revisar(await p.locator("[data-dialogo-tamano]").isHidden(), "   no abre ventana");
  await p.locator("[data-barra-pedido]").waitFor({ state: "visible" });
  revisar((await textoBarra(p)) === "1 platillo · $48", `   barra: "${await textoBarra(p)}"`);
  const anuncio = await p.locator("[data-anuncio-pedido]").textContent();
  revisar(anuncio === "Se agregó Empanada de camarón", `   anuncio: "${anuncio}"`);

  console.log("3. Con tamaños: ventana para elegir");
  const coctel = mas(p, "cocteles", "Camarón");
  await coctel.click();
  const ventana = p.locator("[data-dialogo-tamano]");
  await ventana.waitFor({ state: "visible" });
  const opciones = await ventana.getByRole("radio").count();
  revisar(opciones === 3, `   3 tamaños (${opciones})`);
  revisar(await ventana.getByRole("radio", { name: "Mediano $135" }).count() === 1, '   cada tamaño dice su precio ("Mediano $135")');
  await ventana.getByRole("radio", { name: "Mediano $135" }).check();
  await ventana.getByRole("button", { name: "Uno más" }).click();
  const botonAgregar = ventana.locator("[data-confirmar-tamano]");
  revisar((await botonAgregar.textContent()).trim() === "Agregar · $270", `   botón: "${(await botonAgregar.textContent()).trim()}"`);
  await botonAgregar.click();
  await ventana.waitFor({ state: "hidden" });
  revisar((await textoBarra(p)) === "3 platillos · $318", `   barra: "${await textoBarra(p)}"`);

  console.log("4. Escape no agrega nada");
  await coctel.click();
  await ventana.waitFor({ state: "visible" });
  await p.keyboard.press("Escape");
  await ventana.waitFor({ state: "hidden" });
  revisar((await textoBarra(p)) === "3 platillos · $318", "   la cuenta no cambió");
  const foco = await p.evaluate(() => document.activeElement.getAttribute("aria-label"));
  revisar(foco === "Agregar Camarón, Cócteles", `   el foco regresa al "+" (${foco})`);

  console.log("5. Se guarda al recargar");
  await p.reload();
  await p.waitForSelector("[data-carta][data-origen]");
  await p.locator("[data-barra-pedido]").waitFor({ state: "visible" });
  revisar((await textoBarra(p)) === "3 platillos · $318", `   barra: "${await textoBarra(p)}"`);
  const guardado = await p.evaluate(() => JSON.parse(localStorage.getItem("brisas-pedido")));
  revisar(guardado.lineas[1]?.nombre === "Cócteles · Camarón", `   la cocina sabe cuál camarón: "${guardado.lineas[1]?.nombre}"`);

  console.log("6. La barra no tapa el final de la página");
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(400);
  const { finPie, inicioBarra } = await p.evaluate(() => ({
    finPie: document.querySelector(".pie p:last-child").getBoundingClientRect().bottom,
    inicioBarra: document.querySelector("[data-barra-pedido]").getBoundingClientRect().top,
  }));
  revisar(finPie <= inicioBarra, `   el © queda arriba de la barra (${Math.round(finPie)} ≤ ${Math.round(inicioBarra)})`);
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await p.close();

  console.log("7. Con Supabase caído (respaldo sin ids)");
  const otro = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const { pagina: r, errores: erroresR } = await abrir(otro, (x) => x.route(SUPABASE, (ruta) => ruta.abort()));
  revisar(await r.locator("[data-carta]").getAttribute("data-origen") === "respaldo", "   carta del respaldo");
  await mas(r, "tacos", "Camarón").click();
  await mas(r, "caldos", "Camarón").click();
  const claves = await r.evaluate(() => JSON.parse(localStorage.getItem("brisas-pedido")).lineas.map((l) => l.clave));
  revisar(claves.length === 2 && claves.every((c) => c.startsWith("nombre:")), `   dos líneas distintas por nombre: ${claves.join(" , ")}`);
  revisar(erroresR.length === 0, `   sin errores de JavaScript ${erroresR.join(" | ")}`);

  await navegador.close();
  console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
