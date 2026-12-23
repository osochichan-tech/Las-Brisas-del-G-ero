/* =============================================================
   carta-buscar.js — El buscador y los filtros de la carta en el navegador

   Uso (con el servidor local corriendo en el puerto 8765):
     node pruebas/carta-buscar.js

   Las reglas ("camarones" encuentra "Camarón") se prueban aparte en
   buscar-logica.mjs. Aquí revisamos lo que se ve y se toca.
   ============================================================= */

const { chromium } = require("playwright");

const URL_CARTA = "http://localhost:8765/carta.html";
let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

// Con el respaldo (data/carta.json) la prueba no depende de internet
async function abrir(navegador, opciones = {}, direccion = URL_CARTA) {
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, ...opciones });
  const p = await ctx.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));
  await p.route("**/*.supabase.co/**", (r) => r.abort());
  await p.goto(direccion);
  await p.waitForSelector("[data-carta][data-origen]", { timeout: 15000 });
  return { ctx, p, errores };
}

const visibles = (p, selector) => p.locator(selector).evaluateAll((es) => es.filter((e) => e.checkVisibility()).map((e) => e.textContent.trim()));

(async () => {
  const navegador = await chromium.launch();

  console.log("1. En el celular, «Buscar» abre el campo");
  let { ctx, p, errores } = await abrir(navegador, { hasTouch: true, isMobile: true });
  const abrirBuscador = p.getByRole("button", { name: "Buscar un platillo" });
  const campo = p.getByRole("searchbox", { name: "Buscar un platillo" });
  if (await abrirBuscador.count() === 0) { revisar(false, "   existe el botón «Buscar un platillo»"); await navegador.close(); process.exit(1); }
  revisar(await abrirBuscador.isVisible() && !(await campo.isVisible()), "   cerrado: solo se ve el botón, no estorba a los filtros");
  revisar(await abrirBuscador.evaluate((b) => b.getBoundingClientRect().height >= 44), "   mide al menos 44px de alto (se toca fácil)");
  await abrirBuscador.click();
  revisar(await campo.evaluate((c) => c === document.activeElement), "   al tocarlo se puede escribir de inmediato");
  await p.waitForTimeout(900);
  const franja = await p.evaluate(() => document.querySelector("[data-carta]").closest("section").getBoundingClientRect().top - document.querySelector("[data-barra-filtros]").getBoundingClientRect().bottom);
  revisar(Math.abs(franja) <= 2, `   la barra sube hasta arriba, sin dejar una franja de la portada en medio (${Math.round(franja)}px)`);
  revisar(await campo.evaluate((c) => parseFloat(getComputedStyle(c).fontSize) >= 16), "   letra de 16px o más (así el iPhone no hace zoom)");

  console.log("2. Encuentra mientras escribes");
  await campo.pressSequentially("CAMARONES", { delay: 20 });
  await p.waitForTimeout(500);
  const nombres = await visibles(p, ".renglon");
  revisar(nombres.length > 10 && nombres.length < 150, `   «CAMARONES» deja ${nombres.length} de 150`);
  revisar((await visibles(p, ".renglon mark")).every((t) => /camar[oó]n/i.test(t)), "   lo encontrado va marcado, con su acento");
  revisar(new RegExp(`^${nombres.length} platillos con «CAMARONES»`).test(await p.locator("[data-resumen]").textContent()), `   el resumen lo dice (y lo lee el lector de pantalla): «${await p.locator("[data-resumen]").textContent()}»`);
  revisar((await visibles(p, ".categoria")).length < 26, "   las categorías sin resultados se esconden");
  revisar(await p.evaluate(() => { const r = document.querySelector("[data-resumen]").getBoundingClientRect(); return r.top >= document.querySelector("[data-barra-filtros]").getBoundingClientRect().bottom - 1 && r.bottom < innerHeight; }), "   los resultados quedan a la vista, no tapados por la barra");

  console.log("3. Si no hay nada");
  await campo.fill("sushi");
  await p.waitForTimeout(500);
  const vacio = p.locator("[data-sin-resultados]");
  revisar(await vacio.isVisible() && /«sushi»/.test(await vacio.textContent()), `   dice qué pasó: «${(await vacio.textContent()).replace(/\s+/g, " ").trim()}»`);
  await vacio.getByRole("button", { name: "Ver toda la carta" }).click();
  await p.waitForTimeout(500);
  revisar((await visibles(p, ".renglon")).length === 150, "   y da una salida: «Ver toda la carta»");

  console.log("4. Cerrar la búsqueda");
  await abrirBuscador.click();
  await campo.fill("pulpo");
  await p.waitForTimeout(400);
  await p.getByRole("button", { name: "Cerrar la búsqueda" }).click();
  await p.waitForTimeout(500);
  revisar((await visibles(p, ".renglon")).length === 150 && !(await campo.isVisible()), "   la ✕ limpia, cierra y regresa toda la carta");
  revisar(await p.locator(".renglon mark").count() === 0, "   sin marcas sobrantes en los nombres");
  revisar(await abrirBuscador.evaluate((b) => b === document.activeElement), "   el foco regresa al botón «Buscar»");
  await abrirBuscador.click();
  await campo.fill("pulpo");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(500);
  revisar((await visibles(p, ".renglon")).length === 150, "   Escape hace lo mismo");

  console.log("5. Buscar y filtrar no se pelean");
  await p.locator("[data-filtros] button", { hasText: "Tacos" }).click();
  await p.waitForTimeout(500);
  await abrirBuscador.click();
  await campo.fill("torre");
  await p.waitForTimeout(500);
  revisar((await visibles(p, ".renglon__nombre")).join() === "Torre de mariscos", "   busca en toda la carta aunque estuvieras en «Tacos»");
  await p.getByRole("button", { name: "Cerrar la búsqueda" }).click();
  await p.waitForTimeout(300);
  await p.locator("[data-filtros] button", { hasText: "Postres" }).click();
  await p.waitForTimeout(500);
  const grupos = await p.locator(".categoria").evaluateAll((cs) => [...new Set(cs.filter((c) => c.checkVisibility()).map((c) => c.dataset.grupo))]);
  revisar(grupos.join() === "postres", `   y al elegir un filtro se ve solo ese grupo (${grupos.join()})`);

  console.log("6. La cinta azul se desliza al filtro elegido");
  const cinta = p.locator("[data-cinta-filtros]");
  revisar(await cinta.getAttribute("aria-hidden") === "true" && await cinta.evaluate((c) => getComputedStyle(c).pointerEvents) === "none", "   es adorno: no se lee ni estorba al tocar");
  const medir = () => p.evaluate(() => {
    const xs = getComputedStyle(document.querySelector("[data-cinta-filtros]")).clipPath.match(/polygon\((.*)\)/)[1].split(",").map((q) => q.trim().split(/\s+/).map(parseFloat));
    const b = document.querySelector('[data-filtros] [aria-pressed="true"]');
    return { cinta: [Math.min(...xs.map((q) => q[0])), Math.max(...xs.map((q) => q[0]))], boton: [b.offsetLeft, b.offsetLeft + b.offsetWidth], texto: b.textContent };
  });
  const lugar = await medir();
  revisar(Math.abs(lugar.cinta[0] - lugar.boton[0]) < 2 && Math.abs(lugar.cinta[1] - lugar.boton[1]) < 2, `   queda exactamente sobre «${lugar.texto}» (${lugar.cinta.map(Math.round)} / ${lugar.boton})`);
  const iguales = await p.evaluate(() => { const a = [...document.querySelectorAll("[data-filtros] button")]; const b = [...document.querySelectorAll("[data-cinta-filtros] > *")]; return a.length === b.length && a.every((x, i) => x.textContent === b[i].textContent && Math.abs(x.offsetLeft - b[i].offsetLeft) < 1 && Math.abs(x.offsetWidth - b[i].offsetWidth) < 1); });
  revisar(iguales, "   las letras blancas caen justo encima de las otras (mismo lugar y ancho)");
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  console.log("7. En computadora el campo siempre está a la vista");
  ({ ctx, p, errores } = await abrir(navegador, { viewport: { width: 1280, height: 800 } }));
  const campoPc = p.getByRole("searchbox", { name: "Buscar un platillo" });
  revisar(await campoPc.isVisible() && !(await p.getByRole("button", { name: "Buscar un platillo" }).isVisible()), "   sin tener que abrirlo");
  await campoPc.fill("diabla pulpo");
  await p.waitForTimeout(500);
  revisar((await visibles(p, ".renglon__nombre")).some((n) => n === "Tostada de pulpo a la diabla o a las brisas"), "   «diabla pulpo» encuentra «Tostada de pulpo a la diabla o a las brisas»");
  await campoPc.press("Enter");
  await p.waitForTimeout(300);
  revisar(p.url() === URL_CARTA, "   Enter no recarga la página");
  await p.locator("[data-filtros] button", { hasText: "Bebidas" }).click();
  await p.waitForTimeout(500);
  revisar(await campoPc.inputValue() === "", "   al elegir un filtro se borra lo escrito (ya no buscas, estás viendo un grupo)");
  const dosRenglones = await p.evaluate(() => { const b = document.querySelector('[data-filtros] [aria-pressed="true"]'); const q = getComputedStyle(document.querySelector("[data-cinta-filtros]")).clipPath.match(/polygon\((.*)\)/)[1].split(",").map((x) => parseFloat(x.trim().split(/\s+/)[1])); return Math.abs(Math.min(...q) - b.offsetTop) < 2; });
  revisar(dosRenglones, "   la cinta también llega al segundo renglón de filtros");
  revisar(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, "   nada se sale de lado");
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  console.log("8. Con «reducir movimiento»");
  ({ ctx, p } = await abrir(navegador, { reducedMotion: "reduce" }));
  revisar(await p.locator("[data-cinta-filtros]").evaluate((c) => parseFloat(getComputedStyle(c).transitionDuration)) === 0, "   la cinta cambia de lugar sin deslizarse");
  await p.setViewportSize({ width: 320, height: 568 });
  await p.getByRole("button", { name: "Buscar un platillo" }).click();
  revisar(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, "   en 320px tampoco se sale nada de lado");
  await ctx.close();

  await navegador.close();
  console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
