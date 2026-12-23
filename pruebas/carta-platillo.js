/* =============================================================
   carta-platillo.js — La hoja del platillo: verlo, elegir y agregar

   Uso (con el servidor local corriendo en el puerto 8765):
     node pruebas/carta-platillo.js

   Los arrastres se hacen con un dedo "de verdad" (eventos táctiles del
   navegador, no clics de mouse): si el navegador creyera que la persona
   quiere bajar la página, cancelaría el gesto y la prueba lo notaría.
   ============================================================= */

const { chromium } = require("playwright");

const URL_CARTA = "http://localhost:8765/carta.html";
let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

const CELULAR = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

async function abrir(navegador, opciones = CELULAR) {
  const ctx = await navegador.newContext(opciones);
  ctx.setDefaultTimeout(5000);   // si algo no aparece, que falle pronto
  const p = await ctx.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));
  await p.route("**/*.supabase.co/**", (r) => r.abort());
  await p.goto(URL_CARTA);
  await p.waitForSelector("[data-carta][data-origen]", { timeout: 15000 });
  return { ctx, p, errores, cdp: await ctx.newCDPSession(p) };
}

const renglon = (p, categoria, nombre) => p.locator(`#${categoria} .renglon`).filter({ has: p.getByText(nombre, { exact: true }) });
const ver = (p, categoria, nombre) => renglon(p, categoria, nombre).getByRole("button", { name: nombre, exact: true });
const hoja = (p) => p.locator("[data-hoja-platillo]");
const abierta = (p) => hoja(p).evaluate((d) => d.open);
const texto = async (lugar) => (await lugar.textContent()).trim();

// Un dedo que baja `distancia` pixeles en `ms`. Regresa cuánto se movió la hoja antes de soltar.
async function arrastrar(p, cdp, selector, distancia, ms, pasos = 10) {
  const caja = await p.locator(selector).boundingBox();
  const x = caja.x + caja.width / 2, y = caja.y + 12;
  const dedo = (type, dy) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: y + dy }] });
  await dedo("touchStart", 0);
  for (let i = 1; i <= pasos; i++) {
    await p.waitForTimeout(ms / pasos);
    await dedo("touchMove", (distancia * i) / pasos);
  }
  const movido = await p.evaluate((s) => new DOMMatrix(getComputedStyle(document.querySelector(s).closest("dialog")).transform).m42, selector);
  await dedo("touchEnd", 0);
  return movido;
}

(async () => {
  const navegador = await chromium.launch();

  console.log("1. Tocar el nombre abre el platillo");
  let { ctx, p, errores, cdp } = await abrir(navegador);
  const empanada = ver(p, "entradas", "Empanada de camarón");
  if (await empanada.count() === 0) { revisar(false, "   el nombre es un botón"); await navegador.close(); process.exit(1); }
  revisar(await empanada.getAttribute("aria-haspopup") === "dialog", "   el lector de pantalla avisa que abre una ventana");
  // El dedo cae donde sea del renglón: en un precio, en la foto o en el detalle
  const tocarEn = async (categoria, nombre, que) => {
    const lugar = renglon(p, categoria, nombre).locator(que).first();
    await lugar.scrollIntoViewIfNeeded();
    const donde = await lugar.boundingBox();
    await p.touchscreen.tap(donde.x + donde.width / 2, donde.y + donde.height / 2);
    await p.waitForTimeout(450);
    return (await abierta(p)) && (await texto(hoja(p).locator("[data-titulo-platillo]"))) === nombre;
  };
  revisar(await tocarEn("cocteles", "A la marinera", ".renglon__precio"), "   también si tocas un precio");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(450);
  revisar(await tocarEn("entradas", "Torre de mariscos", ".renglon__foto img"), "   o la foto");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(450);
  revisar(await tocarEn("entradas", "Empanada de camarón", ".renglon__detalle"), "   o el detalle");
  revisar(await texto(hoja(p).locator("[data-titulo-platillo]")) === "Empanada de camarón" && /Por pieza/.test(await hoja(p).textContent()), "   dice el nombre y su detalle");
  revisar(await hoja(p).getByRole("group", { name: "Tamaño" }).count() === 0, "   con un solo precio no pregunta el tamaño");
  revisar(await texto(hoja(p).locator("[data-confirmar-platillo]")) === "Agregar · $48", `   botón: «${await texto(hoja(p).locator("[data-confirmar-platillo]"))}»`);
  revisar(await p.evaluate(() => !document.activeElement.matches("input")), "   no abre el teclado del celular");
  const pegada = await hoja(p).evaluate((d) => { const r = d.getBoundingClientRect(); return Math.round(innerHeight - r.bottom) === 0 && Math.round(r.width) === innerWidth; });
  revisar(pegada, "   en el celular es una hoja pegada abajo, de orilla a orilla");

  console.log("2. Con nota para quien lo prepara");
  const nota = hoja(p).getByRole("textbox", { name: /Nota para quien lo prepara/ });
  await nota.fill("sin cebolla");
  await hoja(p).getByRole("button", { name: "Uno más" }).tap();
  revisar(await texto(hoja(p).locator("[data-confirmar-platillo]")) === "Agregar · $96", "   dos cuestan $96");
  await hoja(p).locator("[data-confirmar-platillo]").tap();
  await p.waitForTimeout(400);
  revisar(!(await abierta(p)) && await texto(p.locator("[data-barra-cuenta]")) === "2 platillos · $96", "   se agregan y la hoja se cierra");
  revisar(await p.evaluate(() => document.activeElement.textContent) === "Empanada de camarón", "   el foco regresa al nombre que tocaste");
  await renglon(p, "entradas", "Empanada de camarón").locator("[data-agregar-platillo]").tap();
  const lineas = await p.evaluate(() => JSON.parse(localStorage.getItem("brisas-pedido")).lineas.map((l) => [l.cantidad, l.nota]));
  revisar(JSON.stringify(lineas) === '[[2,"sin cebolla"],[1,""]]', `   el «+» agrega una normal aparte (${JSON.stringify(lineas)})`);
  await empanada.tap();
  await p.waitForTimeout(350);
  revisar(await nota.inputValue() === "" && await texto(hoja(p).locator("[data-cantidad]")) === "1", "   al volver a abrir, la hoja está limpia");
  await hoja(p).getByRole("button", { name: "Cerrar" }).tap();
  await p.waitForTimeout(350);

  console.log("3. Foto, cuando la hay");
  const foto = hoja(p).locator("[data-foto-platillo] img");
  await ver(p, "entradas", "Torre de mariscos").tap();
  await p.waitForTimeout(600);
  revisar(await foto.isVisible() && await foto.evaluate((i) => i.complete && i.naturalWidth > 0), "   la Torre de mariscos sale con su foto");
  revisar(/torre/i.test(await foto.getAttribute("alt")), `   con su descripción: «${await foto.getAttribute("alt")}»`);
  revisar(await hoja(p).locator("[data-confirmar-platillo]").evaluate((b) => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), "   y el botón «Agregar» se ve sin bajar");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(350);
  await empanada.tap();
  await p.waitForTimeout(350);
  revisar(/pinturas\/camarones\.webp$/.test(await hoja(p).locator(".hoja__foto img").getAttribute("src")), "   la empanada no tiene foto: sale un camarón, que es lo que lleva, y no los ostiones que adornan Entradas");
  revisar(await hoja(p).locator(".hoja__credito").count() === 0 && await hoja(p).locator(".hoja__foto img").getAttribute("alt") === "", "   de adorno: sin el letrero de «comida real»");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(350);
  // La pintura solo sale si es de lo mismo que pides: el T-bone de Carnes no va con una pechuga
  const salen = [];
  for (const [categoria, platillo] of [["entradas", "Ostiones en su concha"], ["carnes", "Arrachera"], ["carnes", "Pechuga a la plancha"], ["postres", "Flan napolitano"], ["postres", "Banana split"], ["cerveza", "Cerveza"], ["cocteles", "Ostión"], ["aguas", "Horchata"]]) {
    await ver(p, categoria, platillo).tap();
    await p.waitForTimeout(350);
    const imagen = hoja(p).locator(".hoja__foto img");
    await imagen.evaluate((i) => i.decode());
    // object-fit: contain, pegada arriba: ¿qué parte de la pintura alcanza a verse?
    const seVe = await imagen.evaluate((i) => {
      const caja = i.getBoundingClientRect(), marco = i.parentElement.getBoundingClientRect();
      const alto = i.naturalHeight * Math.min(caja.width / i.naturalWidth, caja.height / i.naturalHeight);
      return caja.top < marco.top ? 0 : (Math.min(marco.bottom, caja.top + alto) - caja.top) / alto;
    });
    salen.push([platillo, (await imagen.getAttribute("src")).split("/").at(-1), seVe]);
    await p.keyboard.press("Escape");
    await p.waitForTimeout(350);
  }
  revisar(salen.map((s) => s[1]).join() === "entradas.webp,carnes.webp,platos.webp,postres.webp,platos.webp,cerveza.webp,entradas.webp,horchata.webp", `   y las demás, siempre de lo que dice su nombre (${salen.map((s) => `${s[0]}: ${s[1]}`).join(", ")})`);
  revisar(salen.every((s) => s[2] > 0.7), `   sin cortarlas de más: se ve del ${Math.round(Math.min(...salen.map((s) => s[2])) * 100)}% para arriba, siempre desde la punta`);
  const conFoto = await p.locator(".renglon__foto img").evaluateAll((is) => is.map((i) => i.closest(".renglon").querySelector(".renglon__nombre").textContent));
  revisar(conFoto.sort().join() === "Torre de mariscos,Tostadas de atún rasurado", `   en la lista salen en grande solo los que tienen foto (${conFoto.join(", ")})`);

  console.log("4. Con tamaños");
  await ver(p, "cocteles", "Camarón").tap();
  await p.waitForTimeout(350);
  revisar(await hoja(p).getByRole("group", { name: "Tamaño" }).getByRole("radio").count() === 3, "   tres tamaños para elegir");
  await hoja(p).getByText("Grande").tap();
  const total = await texto(hoja(p).locator("[data-confirmar-platillo]"));
  revisar(/^Agregar · \$\d+$/.test(total) && total !== "Agregar · $105", `   el total cambia con el tamaño (${total})`);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(350);

  console.log("4b. Platillos que dan a escoger");
  const guardado = () => p.evaluate(() => JSON.parse(localStorage.getItem("brisas-pedido")).lineas.map((l) => `${l.cantidad} ${l.nombre}`));
  const antes = (await guardado()).length;
  await renglon(p, "camarones", "A la mantequilla").locator("[data-agregar-platillo]").tap();
  await p.waitForTimeout(500);
  revisar(await abierta(p), "   el «+» pregunta cuál en vez de agregar un platillo que no se entiende");
  revisar(await texto(hoja(p).locator("[data-titulo-platillo]")) === "Camarones", "   el título es corto: «Camarones»");
  const cuales = hoja(p).getByRole("group", { name: "¿Cuál quieres?" });
  revisar(await cuales.getByRole("radio").count() === 6 && await cuales.getByRole("radio", { checked: true }).count() === 0, "   seis preparaciones y ninguna elegida por nosotros (una pica)");
  await hoja(p).locator("[data-confirmar-platillo]").tap();
  await p.waitForTimeout(200);
  revisar(await abierta(p) && /Escoge/.test(await hoja(p).getByRole("alert").textContent()), `   sin escoger no se agrega: «${await texto(hoja(p).getByRole("alert"))}»`);
  revisar(await cuales.evaluate((g) => g.contains(document.activeElement)), "   y el foco va a las opciones");
  await cuales.getByText("Al mojo de ajo").tap();
  revisar(await hoja(p).getByRole("alert").count() === 0, "   al escoger se quita el aviso");
  await hoja(p).locator("[data-confirmar-platillo]").tap();
  await p.waitForTimeout(400);
  const nuevas = (await guardado()).slice(antes);
  revisar(!(await abierta(p)) && nuevas.join() === "1 Camarones · Al mojo de ajo", `   la cocina lee: «${nuevas.join()}»`);
  await renglon(p, "aguas", "Pepino con limón").locator("[data-agregar-platillo]").tap();
  await p.waitForTimeout(500);
  await cuales.getByText("Pepino con limón").tap();
  await hoja(p).getByRole("group", { name: "Tamaño" }).getByText("Jarra").tap();
  await hoja(p).locator("[data-confirmar-platillo]").tap();
  await p.waitForTimeout(400);
  const agua = await p.evaluate(() => { const l = JSON.parse(localStorage.getItem("brisas-pedido")).lineas.at(-1); return `${l.nombre} (${l.tamano}) $${l.precio}`; });
  revisar(agua === "Aguas · Pepino con limón (Jarra) $105", `   con tamaño también: «${agua}»`);
  await empanada.tap();
  await p.waitForTimeout(350);
  revisar(await cuales.count() === 0, "   en los demás platillos no se pregunta nada");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(350);

  console.log("5. Jalar la hoja para cerrarla");
  const AGARRADERA = "[data-hoja-platillo] [data-agarradera]";
  await empanada.tap();
  await p.waitForTimeout(600);
  let movido = await arrastrar(p, cdp, AGARRADERA, 60, 1200);
  revisar(Math.abs(movido - 60) < 8, `   la hoja sigue al dedo (dedo 60px, hoja ${Math.round(movido)}px)`);
  await p.waitForTimeout(450);
  revisar(await abierta(p) && await hoja(p).evaluate((d) => new DOMMatrix(getComputedStyle(d).transform).m42) === 0, "   poquito y despacio: regresa a su lugar");
  movido = await arrastrar(p, cdp, AGARRADERA, -120, 300);
  revisar(movido < 0 && movido > -30, `   hacia arriba se resiste, como liga (dedo −120px, hoja ${Math.round(movido)}px)`);
  await p.waitForTimeout(450);
  revisar(await abierta(p), "   y no se cierra");
  await arrastrar(p, cdp, AGARRADERA, 18, 10, 3);
  await p.waitForTimeout(450);
  // Se revisa también el nombre: si la hoja se cerrara, el mismo toque podría abrir el platillo de atrás
  revisar(await abierta(p) && await texto(hoja(p).locator("[data-titulo-platillo]")) === "Empanada de camarón", "   un dedo que tiembla al tocar no es un jalón");
  await arrastrar(p, cdp, AGARRADERA, 60, 100);
  await p.waitForTimeout(450);
  revisar(!(await abierta(p)), "   un jalón rápido, aunque sea corto, la cierra");
  revisar(await p.evaluate(() => document.activeElement.textContent) === "Empanada de camarón", "   el foco regresa al platillo");
  await empanada.tap();
  await p.waitForTimeout(600);
  await arrastrar(p, cdp, AGARRADERA, 260, 2800);
  await p.waitForTimeout(450);
  revisar(!(await abierta(p)), "   si pasa de un tercio de su altura, también (aunque sea despacio)");
  await empanada.tap();
  await p.waitForTimeout(600);
  revisar(await hoja(p).evaluate((d) => new DOMMatrix(getComputedStyle(d).transform).m42) === 0, "   al volver a abrirla está en su lugar");

  console.log("6. Un segundo dedo no la hace brincar");
  const caja = await p.locator(AGARRADERA).boundingBox();
  const y = caja.y + 12;
  const dedos = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  await dedos("touchStart", [{ x: 150, y, id: 0 }]);
  await dedos("touchMove", [{ x: 150, y: y + 30, id: 0 }]);
  await dedos("touchStart", [{ x: 150, y: y + 30, id: 0 }, { x: 260, y, id: 1 }]);
  await dedos("touchMove", [{ x: 150, y: y + 30, id: 0 }, { x: 260, y: y + 200, id: 1 }]);
  await p.waitForTimeout(100);
  const conDos = await hoja(p).evaluate((d) => new DOMMatrix(getComputedStyle(d).transform).m42);
  revisar(Math.abs(conDos - 30) < 6, `   sigue al primero (${Math.round(conDos)}px de 30)`);
  await p.waitForTimeout(600);
  await dedos("touchEnd", []);
  await p.waitForTimeout(450);
  if (await abierta(p)) await p.keyboard.press("Escape");
  await p.waitForTimeout(350);

  console.log("7. «Tu pedido» se cierra igual");
  await p.locator("[data-barra-pedido]").tap();
  await p.waitForTimeout(600);
  await arrastrar(p, cdp, "[data-dialogo-pedido] [data-agarradera]", 80, 120);
  await p.waitForTimeout(450);
  revisar(!(await p.locator("[data-dialogo-pedido]").evaluate((d) => d.open)), "   de un jalón");
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  console.log("8. En pantallas chicas todo cabe");
  await Promise.all([[320, 568], [390, 664], [844, 390]].map(async ([width, height]) => {
    const v = await abrir(navegador, { ...CELULAR, viewport: { width, height } });
    await ver(v.p, "entradas", "Torre de mariscos").tap();
    await v.p.waitForTimeout(600);
    const m = await hoja(v.p).evaluate((d) => {
      const b = d.querySelector("[data-confirmar-platillo]").getBoundingClientRect();
      const t = d.querySelector("[data-titulo-platillo]").getBoundingClientRect();
      return { boton: b.top >= 0 && b.bottom <= innerHeight + 0.5, titulo: t.top >= 0 && t.bottom <= innerHeight, renglones: (() => { const g = document.createRange(); g.selectNodeContents(d.querySelector("[data-confirmar-platillo]")); return new Set([...g.getClientRects()].map((r) => Math.round(r.top))).size; })(), lado: d.scrollWidth - d.clientWidth, pagina: document.documentElement.scrollWidth - innerWidth };
    });
    revisar(m.boton && m.titulo && m.renglones === 1 && m.lado <= 0 && m.pagina <= 0, `   ${width}×${height}: nombre y «Agregar» a la vista (en un renglón), nada se sale de lado ${JSON.stringify(m)}`);
    await v.ctx.close();
  }));

  console.log("9. En computadora es una ventana al centro");
  ({ ctx, p, errores, cdp } = await abrir(navegador, { viewport: { width: 1280, height: 800 } }));
  await ver(p, "atun", "Tostadas de atún rasurado").click();
  await p.waitForTimeout(400);
  const centro = await hoja(p).evaluate((d) => { const r = d.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2 - document.documentElement.clientWidth / 2), y: Math.round(r.top + r.height / 2 - innerHeight / 2), asa: d.querySelector(".hoja__asa").checkVisibility() }; });
  revisar(Math.abs(centro.x) <= 1 && Math.abs(centro.y) <= 1 && !centro.asa, `   centrada y sin la rayita para jalar ${JSON.stringify(centro)}`);
  const agarradera = await p.locator(AGARRADERA).boundingBox();
  await p.mouse.move(agarradera.x + 60, agarradera.y + 20);
  await p.mouse.down();
  await p.mouse.move(agarradera.x + 60, agarradera.y + 160, { steps: 4 });
  const fija = await hoja(p).evaluate((d) => new DOMMatrix(getComputedStyle(d).transform).m42);
  await p.mouse.up();
  revisar(fija === 0 && await abierta(p), "   no se arrastra con el mouse");
  await p.mouse.click(20, 400);
  await p.waitForTimeout(300);
  revisar(!(await abierta(p)), "   se cierra al hacer clic afuera");
  await ver(p, "entradas", "Empanada de camarón").focus();
  await p.keyboard.press("Enter");
  await p.waitForTimeout(300);
  revisar(await abierta(p), "   con teclado: Enter la abre");
  await p.keyboard.press("Tab");
  revisar(await p.evaluate(() => Boolean(document.activeElement.closest("[data-hoja-platillo]"))), "   y Tab se queda adentro");
  revisar(errores.length === 0, `   sin errores de JavaScript ${errores.join(" | ")}`);
  await ctx.close();

  console.log("10. Con «reducir movimiento»");
  ({ ctx, p, cdp } = await abrir(navegador, { ...CELULAR, reducedMotion: "reduce" }));
  await ver(p, "entradas", "Empanada de camarón").tap();
  const mov = await hoja(p).evaluate((d) => new DOMMatrix(getComputedStyle(d).transform).m42);
  revisar(mov === 0, "   aparece en su lugar, sin subir");
  await ctx.close();

  await navegador.close();
  console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
