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
  console.log("0. Ya no hay cargo para llevar");
  const fs = require("fs");
  for (const archivo of ["index.html", "carta.html"]) {
    const html = fs.readFileSync(`${__dirname}/../${archivo}`, "utf8");
    // $5 seguido de algo que no es número ($50, $500 sí se valen)
    revisar(!/\$5(?!\d)/.test(html) && !html.includes("Para llevar"), `   ${archivo}: sin "+$5" ni "Para llevar"`);
  }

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
  revisar(await p.locator("[data-hoja-platillo]").isHidden(), "   no abre ventana");
  await p.locator("[data-barra-pedido]").waitFor({ state: "visible" });
  revisar((await textoBarra(p)) === "1 platillo · $48", `   barra: "${await textoBarra(p)}"`);
  const anuncio = await p.locator("[data-anuncio-pedido]").textContent();
  revisar(anuncio === "Se agregó Empanada de camarón", `   anuncio: "${anuncio}"`);
  const conPalomita = await mas(p, "entradas", "Empanada de camarón").evaluate((b) => b.classList.contains("renglon__agregar--hecho"));
  revisar(conPalomita, "   el «+» se vuelve «✓» para confirmar");
  await p.waitForTimeout(1200);
  const regreso = await mas(p, "entradas", "Empanada de camarón").evaluate((b) => !b.classList.contains("renglon__agregar--hecho"));
  revisar(regreso, "   y al segundo vuelve a ser «+»");

  console.log("3. Con tamaños: ventana para elegir");
  const coctel = mas(p, "cocteles", "Camarón");
  await coctel.click();
  const ventana = p.locator("[data-hoja-platillo]");
  await ventana.waitFor({ state: "visible" });
  const opciones = await ventana.getByRole("radio").count();
  revisar(opciones === 3, `   3 tamaños (${opciones})`);
  revisar(await ventana.getByRole("radio", { name: "Mediano $135" }).count() === 1, '   cada tamaño dice su precio ("Mediano $135")');
  await ventana.getByRole("radio", { name: "Mediano $135" }).check();
  await ventana.getByRole("button", { name: "Uno más" }).click();
  const botonAgregar = ventana.locator("[data-confirmar-platillo]");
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
  await otro.close();

  /* ----- De aquí en adelante: la ventana "Tu pedido" (Tarea 3) ----- */

  // Contexto nuevo con hora fija en horario (mediodía en Pachuca) y window.open
  // interceptado: así la prueba ve la URL de WhatsApp sin abrir otra pestaña.
  async function nuevaPagina(opciones = {}, hora = "2026-12-17T18:00:00Z") {
    const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, ...opciones });
    const pg = await ctx.newPage();
    const errs = [];
    pg.on("pageerror", (e) => errs.push(e.message));
    await pg.clock.setFixedTime(hora);
    await pg.addInitScript(() => { window.open = (url) => { window.__abierto = url; window.__veces = (window.__veces || 0) + 1; return {}; }; });
    await pg.goto(URL_CARTA);
    await pg.waitForSelector("[data-carta][data-origen]", { timeout: 15000 });
    return { ctx, pg, errs };
  }
  const abrirVentana = async (pg) => {
    await pg.locator("[data-barra-pedido]").click();
    await pg.locator("[data-dialogo-pedido]").waitFor({ state: "visible" });
  };
  // ¿Dónde quedó el foco? Debe ser algo visible de la página, no "la nada" (body)
  const focoVisible = (pg) => pg.evaluate(() => {
    const e = document.activeElement;
    return e && e !== document.body && e.getClientRects().length > 0 ? e.id || e.tagName : null;
  });
  const mensajeEsperado = (pg) => pg.evaluate(async () => {
    const m = await import("/js/pedido.js");
    return m.armarMensaje(m.cargarPedido());
  });

  console.log("8. Ventana del pedido: cantidades, quitar y notas");
  let { ctx, pg, errs } = await nuevaPagina();
  await mas(pg, "entradas", "Empanada de camarón").click();
  await mas(pg, "cocteles", "Camarón").click();
  await pg.locator("[data-hoja-platillo] [data-confirmar-platillo]").click();
  await abrirVentana(pg);
  const ventanaPedido = pg.locator("[data-dialogo-pedido]");
  revisar(await ventanaPedido.locator("[data-linea]").count() === 2, "   dos líneas");
  const masEmp = ventanaPedido.getByRole("button", { name: "Agregar uno de Entradas · Empanada de camarón", exact: true });
  const menosEmp = ventanaPedido.getByRole("button", { name: "Quitar uno de Entradas · Empanada de camarón", exact: true });
  revisar(await masEmp.count() === 1 && await menosEmp.count() === 1, '   botones "Agregar uno de …" / "Quitar uno de …"');
  await masEmp.click();
  const subtotal = () => ventanaPedido.locator("[data-subtotal]").textContent();
  revisar((await subtotal()) === "$201", `   + sube el subtotal (${await subtotal()})`);
  revisar(await pg.evaluate(() => document.activeElement.getAttribute("aria-label")) === "Agregar uno de Entradas · Empanada de camarón", "   el foco se queda en el botón");
  await menosEmp.click();
  await menosEmp.click();
  const cantidadEmp = await ventanaPedido.locator("[data-linea]").first().locator("[data-cantidad-linea]").textContent();
  revisar(cantidadEmp === "1", `   − en 1 se queda en 1 (${cantidadEmp})`);
  await ventanaPedido.locator("[data-linea]").first().locator("[data-nota]").fill("sin cebolla & bien dorada");
  await ventanaPedido.getByRole("button", { name: "Quitar Cócteles · Camarón (Chico)", exact: true }).click();
  revisar(await ventanaPedido.locator("[data-linea]").count() === 1, "   Quitar borra la línea");
  revisar((await subtotal()) === "$48", `   subtotal: ${await subtotal()}`);

  console.log("9. Domicilio y recoger");
  const textoEnvio = "Sin costo dentro de la misma colonia. Para otras zonas, el costo depende de la distancia; te lo confirmamos por WhatsApp junto con el total de tu pedido.";
  const avisoEnvio = ventanaPedido.locator("[data-aviso-envio]");
  revisar(await avisoEnvio.isVisible() && (await avisoEnvio.textContent()).trim() === textoEnvio, "   a domicilio: aviso de envío con el texto exacto");
  const pagos = async () => (await ventanaPedido.locator('[name="pago"]:visible').evaluateAll((r) => r.map((x) => x.value))).join(",");
  revisar((await pagos()) === "efectivo,transferencia", `   a domicilio: efectivo o transferencia (${await pagos()})`);
  revisar(await pg.locator("#pedido-paga-con").getAttribute("inputmode") === "numeric", "   «¿Con cuánto pagas?» abre teclado de números");
  await ventanaPedido.locator('[name="modo"][value="recoger"]').check();
  revisar(await avisoEnvio.isHidden(), "   al recoger: sin aviso de envío");
  revisar((await pagos()) === "efectivo,tarjeta", `   al recoger: efectivo o tarjeta (${await pagos()})`);
  revisar(await ventanaPedido.locator('[name="sucursal"]').count() === 2, "   al recoger: elige sucursal");
  await ventanaPedido.locator('[name="modo"][value="domicilio"]').check();
  await pg.locator("#pedido-paga-con").pressSequentially("$5o0 pesos");
  const soloDigitos = await pg.locator("#pedido-paga-con").inputValue();
  revisar(soloDigitos === "50", `   «¿Con cuánto pagas?» solo acepta números («$5o0 pesos» → «${soloDigitos}»)`);
  await ventanaPedido.locator('[name="modo"][value="recoger"]').check();
  const guardadoPaga = await pg.evaluate(() => JSON.parse(localStorage.getItem("brisas-pedido")).entrega.pagaCon);
  revisar(guardadoPaga === "", `   al cambiar a recoger se borra «¿Con cuánto pagas?» (${JSON.stringify(guardadoPaga)})`);
  await ventanaPedido.locator('[name="modo"][value="domicilio"]').check();
  revisar(await pg.locator("#pedido-paga-con").inputValue() === "", "   y el campo queda vacío al regresar a domicilio");
  await ventanaPedido.locator('[name="modo"][value="recoger"]').check();
  revisar(await pg.locator("#pedido-direccion").isHidden(), "   al recoger: no pide dirección");

  console.log("10. Faltan datos");
  await ventanaPedido.locator('[name="modo"][value="domicilio"]').check();
  await pg.locator("[data-enviar-pedido]").click();
  const falta = await ventanaPedido.locator("[data-mensaje-pedido]").textContent();
  revisar(falta === "Escribe tu nombre.", `   mensaje: "${falta}"`);
  revisar(await pg.evaluate(() => document.activeElement.id) === "pedido-nombre", "   el foco va al nombre");
  revisar(await pg.evaluate(() => window.__abierto) === undefined, "   no se abre WhatsApp");

  console.log("11. Enviar");
  await pg.locator("#pedido-nombre").fill("Ana López");
  revisar(await ventanaPedido.locator("[data-mensaje-pedido]").textContent() === "", "   al escribir, el mensaje de error se borra");
  await pg.locator("#pedido-direccion").fill("Calle Hidalgo 12 #3, col. Centro");
  await pg.locator("#pedido-referencias").fill("casa azul ¿la ves? 🏠");
  await pg.locator("#pedido-paga-con").fill("500");
  await pg.locator("[data-enviar-pedido]").click();
  const abierto = await pg.evaluate(() => window.__abierto);
  revisar(abierto?.startsWith("https://wa.me/527712211301?text="), "   abre wa.me/527712211301");
  const esperado = await mensajeEsperado(pg);
  revisar(abierto && decodeURIComponent(abierto.split("?text=")[1]) === esperado, "   el texto es exactamente el mensaje armado");
  revisar(esperado.includes("Nota: sin cebolla & bien dorada") && esperado.includes("Pago: efectivo (paga con $500)"), "   lleva la nota y el pago");
  await pg.reload();
  await pg.waitForSelector("[data-carta][data-origen]");
  await abrirVentana(pg);
  revisar(await pg.locator("#pedido-nombre").inputValue() === "Ana López", "   al recargar recuerda el nombre");
  revisar(await ventanaPedido.locator("[data-nota]").first().inputValue() === "sin cebolla & bien dorada", "   y la nota");
  await pg.locator("[data-enviar-pedido]").click();
  await ventanaPedido.locator("[data-pedido-nuevo]").waitFor({ state: "visible" });
  const avisoEnviado = (await ventanaPedido.locator("[data-pedido-enviado]").textContent()).replace(/\s+/g, " ");
  revisar(avisoEnviado.includes("en un momento te atendemos"), "   al enviar avisa que en un momento lo atienden");
  revisar(await ventanaPedido.locator("[data-pedido-enviado] [role='status'], [data-pedido-enviado][role='status']").count() === 1, "   y ese aviso se anuncia a lectores de pantalla");
  await ventanaPedido.locator("[data-pedido-nuevo]").click();
  await ventanaPedido.waitFor({ state: "hidden" });
  revisar(await pg.locator("[data-barra-pedido]").isHidden(), "   «Empezar un pedido nuevo» vacía y oculta la barra");
  const focoNuevo = await focoVisible(pg);
  revisar(focoNuevo === "titulo-carta", `   el foco no se pierde: va al título de la carta (${focoNuevo})`);
  revisar(errs.length === 0, `   sin errores de JavaScript ${errs.join(" | ")}`);

  console.log("12. Pedido vacío");
  await mas(pg, "entradas", "Empanada de camarón").click();
  await abrirVentana(pg);
  await ventanaPedido.getByRole("button", { name: "Quitar Entradas · Empanada de camarón", exact: true }).click();
  revisar(await ventanaPedido.getByText("Aún no agregas platillos").isVisible(), '   dice "Aún no agregas platillos"');
  await ventanaPedido.getByRole("button", { name: "Ver la carta" }).click();
  await ventanaPedido.waitFor({ state: "hidden" });
  revisar(await pg.locator("[data-barra-pedido]").isHidden(), "   «Ver la carta» cierra y la barra se oculta");
  const focoVacio = await focoVisible(pg);
  revisar(focoVacio === "titulo-carta", `   el foco no se pierde (${focoVacio})`);
  await ctx.close();

  console.log("12b. El aviso de sucursal se quita al elegir cualquiera");
  ({ ctx, pg, errs } = await nuevaPagina());
  await mas(pg, "entradas", "Empanada de camarón").click();
  await abrirVentana(pg);
  const ventanaB = pg.locator("[data-dialogo-pedido]");
  await ventanaB.locator('[name="modo"][value="recoger"]').check();
  await pg.locator("#pedido-nombre").fill("Ana");
  await pg.locator("[data-enviar-pedido]").click();
  revisar(await ventanaB.locator('[name="sucursal"][aria-invalid="true"]').count() > 0, "   sin sucursal: se marca el error");
  await ventanaB.locator('[name="sucursal"][value="Plutarco"]').check();
  const marcados = await ventanaB.locator('[aria-invalid="true"]').count();
  revisar(marcados === 0, `   al elegir Plutarco no queda nada marcado (${marcados})`);

  console.log("12c. Doble toque en «Enviar»");
  await pg.locator("[data-enviar-pedido]").dblclick();
  await pg.locator("[data-enviar-pedido]").click();
  const veces = await pg.evaluate(() => window.__veces);
  revisar(veces === 1, `   WhatsApp se abre una sola vez (${veces})`);
  await ctx.close();

  console.log("13. Ubicación");
  ({ ctx, pg, errs } = await nuevaPagina({ permissions: ["geolocation"], geolocation: { latitude: 20.1234, longitude: -98.7321 } }));
  await mas(pg, "entradas", "Empanada de camarón").click();
  await abrirVentana(pg);
  await pg.locator("[data-ubicacion]").click();
  await pg.getByText("Ubicación agregada ✓").waitFor({ timeout: 5000 }).catch(() => {});
  revisar(await pg.getByText("Ubicación agregada ✓").isVisible(), "   con permiso: «Ubicación agregada ✓»");
  revisar((await mensajeEsperado(pg)).includes("Ubicación: https://maps.google.com/?q=20.1234"), "   el mensaje lleva el enlace del mapa");
  await ctx.close();
  ({ ctx, pg, errs } = await nuevaPagina());
  await mas(pg, "entradas", "Empanada de camarón").click();
  await abrirVentana(pg);
  await pg.locator("[data-ubicacion]").click();
  const sinPermiso = "No pudimos obtener tu ubicación. Escribe bien tus referencias y listo.";
  await pg.getByText(sinPermiso).waitFor({ timeout: 5000 }).catch(() => {});
  revisar(await pg.getByText(sinPermiso).isVisible(), "   sin permiso: aviso amable");
  await pg.locator("#pedido-nombre").fill("Ana");
  await pg.locator("#pedido-direccion").fill("Calle 1");
  await pg.locator("[data-enviar-pedido]").click();
  revisar(Boolean(await pg.evaluate(() => window.__abierto)), "   y se puede enviar igual");
  revisar(errs.length === 0, `   sin errores de JavaScript ${errs.join(" | ")}`);
  await ctx.close();

  console.log("14. Platillo que ya no está en la carta");
  ({ ctx, pg, errs } = await nuevaPagina());
  await pg.evaluate(() => localStorage.setItem("brisas-pedido", JSON.stringify({
    version: 1,
    lineas: [{ clave: "nombre:entradas/Platillo que ya no existe|", nombre: "Entradas · Platillo que ya no existe", tamano: null, precio: 99, cantidad: 1, nota: "" }],
    entrega: { nombre: "Ana", direccion: "Calle 1" },
  })));
  await pg.reload();
  await pg.waitForSelector("[data-carta][data-origen]");
  await abrirVentana(pg);
  revisar(await pg.locator("[data-dialogo-pedido]").getByText("Ya no está en la carta").isVisible(), "   la línea dice «Ya no está en la carta»");
  await pg.locator("[data-enviar-pedido]").click();
  const nada = await pg.locator("[data-dialogo-pedido]").locator("[data-mensaje-pedido]").textContent();
  revisar(nada === "Ninguno de tus platillos está disponible ahora.", `   no se puede enviar: "${nada}"`);
  revisar(await pg.evaluate(() => window.__abierto) === undefined, "   no se abre WhatsApp");
  revisar(await pg.locator("[data-dialogo-pedido]").locator("[data-aviso-cerrado]").isHidden(), "   en horario: sin aviso de cerrado");
  const barraNoDisp = await textoBarra(pg);
  revisar(barraNoDisp === "Platillos no disponibles", `   la barra lo dice en vez de «0 platillos · $0» («${barraNoDisp}»)`);
  await ctx.close();

  console.log("15. Fuera de horario (9 pm en Pachuca)");
  ({ ctx, pg, errs } = await nuevaPagina({}, "2026-12-17T03:00:00Z"));
  await mas(pg, "entradas", "Empanada de camarón").click();
  await abrirVentana(pg);
  revisar(await pg.locator("[data-dialogo-pedido]").locator("[data-aviso-cerrado]").isVisible(), "   aviso de cerrado visible");
  await pg.locator("#pedido-nombre").fill("Ana");
  await pg.locator("#pedido-direccion").fill("Calle 1");
  await pg.locator("[data-enviar-pedido]").click();
  revisar(Boolean(await pg.evaluate(() => window.__abierto)), "   y se puede enviar igual");
  await ctx.close();

  console.log("16. Cookies bloqueadas (leer localStorage lanza error)");
  const ctxBloq = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const pb = await ctxBloq.newPage();
  const errsB = [];
  pb.on("pageerror", (e) => errsB.push(e.message));
  await pb.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new DOMException("bloqueado", "SecurityError"); } });
  });
  await pb.goto(URL_CARTA);
  const cargo = await pb.waitForSelector("[data-carta][data-origen]", { timeout: 15000 }).then(() => true, () => false);
  revisar(cargo && (await pb.locator(".renglon").count()) === 150, "   la carta se ve completa");
  if (cargo) {
    await mas(pb, "entradas", "Empanada de camarón").click();
    revisar((await textoBarra(pb)) === "1 platillo · $48", "   y se puede pedir (el pedido vive en memoria)");
  }
  revisar(errsB.length === 0, `   sin errores de JavaScript ${errsB.join(" | ")}`);
  await ctxBloq.close();

  await navegador.close();
  console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
