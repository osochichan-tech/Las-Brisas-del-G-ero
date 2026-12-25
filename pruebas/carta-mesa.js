/* =============================================================
   carta-mesa.js — Pedir desde la mesa con el QR (en un navegador de verdad)

   Uso (con el servidor local corriendo en el puerto 8765):
     node pruebas/carta-mesa.js

   No manda nada al restaurante: Playwright intercepta las llamadas y
   contesta un "restaurante" de mentira, que también sabe fallar. La carta
   también es de mentira: sale de data/carta.json, con ids como en Supabase.
   ============================================================= */

const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");

const CARTA = "http://localhost:8765/carta.html";
const QR = `${CARTA}?sucursal=cubitos&mesa=4&codigo=7kq2m`;
const CELULAR = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

/* ---------- La carta, como la contestaría Supabase ---------- */

const { grupos, categorias } = JSON.parse(readFileSync(join(__dirname, "../data/carta.json"), "utf8"));
const platillos = categorias.flatMap((c) => c.platillos.map((p) => ({ categoria_id: c.id, detalle: null, ...p })));
platillos.forEach((p, i) => { p.id = i + 1; });
const TABLAS = { grupos, categorias: categorias.map(({ grupo, platillos: _, ...c }) => ({ ...c, grupo_id: grupo })), platillos };
const idDe = (categoria, nombre) => platillos.find((p) => p.categoria_id === categoria && p.nombre.startsWith(nombre)).id;

/* ---------- El restaurante de mentira ---------- */

function abrirRestaurante() {
  return {
    pedidos: [], llamadas: [], consultas: [],
    modo: "bien",        // "bien", "caido", "lento" o el error que debe contestar
    estados: {},         // folio → "preparando", "listo"…
    correcciones: {},    // folio → { total, lineas } cuando el mesero cambia algo
    async contestar(ruta) {
      const peticion = ruta.request();
      const cual = new URL(peticion.url()).pathname.split("/").at(-1);
      const cuerpo = peticion.postDataJSON();
      const responder = (status, datos) => ruta.fulfill({ status, contentType: "application/json", body: JSON.stringify(datos) });

      if (cual === "estado") {
        const folios = new URL(peticion.url()).searchParams.get("folios").split(",");
        this.consultas.push(folios);
        if (this.modo === "caido") return ruta.abort();
        return responder(200, { pedidos: folios.filter((f) => this.estados[f]).map((folio) => ({ folio, estado: this.estados[folio], ...this.correcciones[folio] })) });
      }
      // Este restaurante todavía no manda la cuenta: pedirla nada más le avisa al mesero (lo nuevo está en carta-cuenta.js)
      if (cual === "cuenta") return this.modo === "caido" ? ruta.abort() : ruta.fulfill({ status: 404, body: "Not found" });
      (cual === "pedido" ? this.pedidos : this.llamadas).push(cuerpo);
      if (this.modo === "caido") return ruta.abort();
      if (this.modo === "lento") await new Promise((r) => setTimeout(r, 700));
      else if (this.modo !== "bien") return responder(this.modo === "mesa" ? 403 : 409, { error: this.modo });
      if (cual === "llamada") return responder(200, { ok: true });

      const lineas = cuerpo.lineas.map(({ id, tamano, cantidad, nota, opcion }) => {
        const platillo = platillos.find((p) => p.id === id);
        const categoria = categorias.find((c) => c.id === platillo.categoria_id);
        const precio = platillo.precios[tamano ? categoria.tamanos.indexOf(tamano) : 0];
        return { cantidad, nombre: `${categoria.nombre} · ${opcion ?? platillo.nombre}`, tamano, precio, nota };
      });
      const total = lineas.reduce((suma, l) => suma + l.cantidad * l.precio, 0);
      return responder(200, { pedido: 30 + this.pedidos.length, hora: "2026-12-23T19:42:00.000Z", total, lineas });
    },
  };
}

async function preparar(ctx, restaurante, { conSupabase = true } = {}) {
  ctx.setDefaultTimeout(5000);   // si algo no aparece, que falle pronto
  await ctx.route("**/*.supabase.co/**", (r) => {
    const tabla = new URL(r.request().url()).pathname.split("/").at(-1);
    return conSupabase && TABLAS[tabla] ? r.fulfill({ contentType: "application/json", body: JSON.stringify(TABLAS[tabla]) }) : r.abort();
  });
  await ctx.route("**/_api/mesa/**", (r) => restaurante.contestar(r));
}

async function abrir(ctx, url) {
  const p = await ctx.newPage();
  p.errores = [];
  p.on("pageerror", (e) => p.errores.push(e.message));
  await p.goto(url);
  await p.waitForSelector("[data-carta][data-origen]", { timeout: 15000 });
  return p;
}

const texto = async (lugar) => (await lugar.textContent()).replace(/\s+/g, " ").trim();
const visible = (p, selector) => p.locator(selector).first().isVisible();
const agregar = (p, categoria, nombre) =>
  p.locator(`#${categoria} .renglon`).filter({ has: p.getByText(nombre, { exact: true }) }).locator("[data-agregar-platillo]").tap();
const barra = (p) => p.locator("[data-barra-mesa]");
const llamar = (p) => barra(p).locator("[data-abrir-llamada]");
const tuPedido = (p) => barra(p).locator("[data-barra-pedido]");
const ventana = (p) => p.locator("[data-dialogo-pedido]");
const enviar = (p) => ventana(p).getByRole("button", { name: "Enviar a mi mesero" });
const asentar = (p) => p.waitForTimeout(500);   // que terminen de subir o bajar las hojas

(async () => {
  const navegador = await chromium.launch();

  console.log("1. Escanear el QR");
  let restaurante = abrirRestaurante();
  let ctx = await navegador.newContext(CELULAR);
  await preparar(ctx, restaurante);
  let p = await abrir(ctx, QR);
  if (!(await visible(p, "[data-letrero-mesa]"))) { revisar(false, "   dice en qué mesa estás"); await navegador.close(); process.exit(1); }
  revisar(/Mesa 4/i.test(await texto(p.locator("[data-letrero-mesa]"))) && /Cubitos/.test(await texto(p.locator("[data-letrero-mesa]"))), `   dice en qué mesa estás («${await texto(p.locator("[data-letrero-mesa]"))}»)`);
  revisar(!(await visible(p, ".encabezado__accion")) && !(await visible(p, ".whatsapp-flotante")), "   sin botones de WhatsApp: ya estás aquí");
  revisar(await llamar(p).isVisible() && await tuPedido(p).isVisible(), `   abajo: «${await texto(llamar(p))}» y «${await texto(tuPedido(p))}»`);
  revisar(!p.url().includes("codigo"), "   el código se quita de la dirección (si compartes la carta, no compartes tu mesa)");
  await p.reload();
  await p.waitForSelector("[data-carta][data-origen]");
  revisar(await visible(p, "[data-letrero-mesa]"), "   al recargar sigues en tu mesa");
  const encimados = await p.evaluate(() => {
    const caja = (s) => document.querySelector(s).getBoundingClientRect();
    const [a, b] = [caja(".asistente-boton"), caja("[data-barra-mesa]")];
    return a.bottom > b.top && a.right > b.left;
  });
  revisar(!encimados, "   el asistente no se encima en la barra");
  await p.locator(".asistente-boton").tap();
  await asentar(p);
  revisar(!(await barra(p).isVisible()), "   con el asistente abierto la barra se quita, para no asomarse por debajo");
  await p.keyboard.press("Escape");
  await asentar(p);
  revisar(await tuPedido(p).isVisible(), "   y al cerrarlo regresa");

  console.log("2. Pedir");
  await agregar(p, "entradas", "Empanada de camarón");
  await agregar(p, "entradas", "Empanada de camarón");
  await agregar(p, "tacos", "Don Ernesto");
  revisar(/\$251/.test(await texto(tuPedido(p))), `   la barra lleva la cuenta («${await texto(tuPedido(p))}»)`);
  await tuPedido(p).tap();
  await asentar(p);
  const dice = await texto(ventana(p));
  revisar(/Mesa 4/.test(dice), "   la ventana dice la mesa");
  const sobran = [];
  for (const nombre of ["Nombre", "Dirección", "¿Con cuánto pagas?"]) if (await ventana(p).getByLabel(nombre).isVisible()) sobran.push(nombre);
  for (const nombre of ["A domicilio", "Efectivo", "Enviar pedido por WhatsApp"]) if (await ventana(p).getByText(nombre, { exact: true }).isVisible()) sobran.push(nombre);
  revisar(sobran.length === 0, `   no pide dirección, pago ni WhatsApp (sobra: ${sobran.join(", ") || "nada"})`);
  await ventana(p).locator("[data-nota]").first().fill("sin cebolla");
  await enviar(p).tap();
  await ventana(p).locator(".comanda").first().waitFor();
  const { folio, ...pedido } = restaurante.pedidos[0];
  revisar(/^[0-9a-f-]{36}$/.test(folio) && JSON.stringify(pedido) === JSON.stringify({
    sucursal: "cubitos", mesa: 4, codigo: "7kq2m",
    lineas: [
      { id: idDe("entradas", "Empanada de camarón"), tamano: null, opcion: null, cantidad: 2, nota: "sin cebolla" },
      { id: idDe("tacos", "Don Ernesto"), tamano: null, opcion: null, cantidad: 1, nota: "" },
    ],
  }), "   al restaurante le llega la mesa, los platillos y la nota (sin precios)");
  const comanda = ventana(p).locator(".comanda").first();
  const papel = await texto(comanda);
  revisar(/Empanada de camarón/.test(papel) && /\$251/.test(papel) && /sin cebolla/.test(papel), "   queda escrito en una comanda");
  revisar(/N\.º 0031/.test(papel), "   con el mismo folio que ve el mesero en la suya");
  revisar(/confirm/i.test(await texto(comanda.locator("[data-sello]"))), `   el sello dice cómo va («${await texto(comanda.locator("[data-sello]"))}»)`);
  revisar(!(await enviar(p).isVisible()) && !/\$/.test(await texto(tuPedido(p))), "   el pedido queda en blanco, listo para pedir otra cosa");
  revisar(await p.evaluate(() => document.querySelector("[data-comandas]").getBoundingClientRect().top < document.querySelector("[data-pedido-vacio]").getBoundingClientRect().top), "   primero la comanda y después «¿Se te antoja algo más?»");
  revisar(await p.evaluate(() => document.querySelector("[data-dialogo-pedido]").contains(document.activeElement)), "   el foco no se pierde");
  await ventana(p).getByRole("button", { name: "Cerrar" }).tap();
  await asentar(p);

  console.log("3. ¿Cómo va?");
  restaurante.estados[folio] = "preparando";
  await tuPedido(p).tap();
  await p.waitForFunction(() => /preparación/.test(document.querySelector("[data-sello]").textContent)).catch(() => {});
  revisar(/preparación/.test(await texto(comanda.locator("[data-sello]"))), `   al abrir la ventana se pone al día («${await texto(comanda.locator("[data-sello]"))}»)`);
  revisar(JSON.stringify(restaurante.consultas.at(-1)) === JSON.stringify([folio]), "   solo pregunta por lo que se pidió desde este teléfono");
  await ventana(p).getByRole("button", { name: "Cerrar" }).tap();
  await asentar(p);

  console.log("3b. Con «Tu pedido» abierto se ve cambiar el sello");
  {
    const cocina = abrirRestaurante();
    const otro = await navegador.newContext(CELULAR);
    await preparar(otro, cocina);
    const m = await otro.newPage();
    await m.clock.install();   // un reloj de mentira: adelantar cinco minutos toma un instante
    await m.goto(QR);
    await m.waitForSelector("[data-carta][data-origen]");
    const adelantar = async (segundos) => { await m.clock.runFor(segundos * 1000); await m.waitForTimeout(60); };
    // De 5 en 5 segundos: con saltos grandes, mesa.js daría por perdida una pregunta antes de que salga
    const dejarPasar = async (segundos) => { for (let i = 0; i < segundos; i += 5) { await m.clock.runFor(5000); await m.waitForTimeout(15); } };
    const selloAhora = () => texto(ventana(m).locator("[data-sello]").first());
    await agregar(m, "entradas", "Empanada de camarón");
    await tuPedido(m).tap();
    await m.clock.runFor(500);
    await enviar(m).tap();
    await ventana(m).locator(".comanda").first().waitFor();
    const suFolio = cocina.pedidos[0].folio;

    await adelantar(4);
    revisar(cocina.consultas.length === 0, "   recién enviado no pregunta todavía");
    cocina.estados[suFolio] = "preparando";
    await adelantar(2);
    revisar(cocina.consultas.length === 1 && /preparación/.test(await selloAhora()), `   a los 5 segundos cambia solo, sin tocar nada («${await selloAhora()}»)`);
    const aviso = await texto(m.locator("[data-aviso-comanda]"));
    revisar(/confirm/i.test(aviso) && !/Pasa a tu mesa/.test(aviso), `   y el aviso ya no dice que falta confirmar («${aviso}»)`);

    cocina.correcciones[suFolio] = { total: 96, lineas: [{ cantidad: 2, nombre: "Entradas · Empanada de camarón", tamano: null, precio: 48, nota: "" }] };
    await adelantar(6);
    revisar(cocina.consultas.length === 1, "   la segunda pregunta espera más");
    await adelantar(5);
    revisar(cocina.consultas.length === 2 && /\$96/.test(await texto(ventana(m).locator(".comanda").first())), "   si el mesero corrige una cantidad, el papel se corrige");
    await dejarPasar(420);
    const deVista = cocina.consultas.length;
    revisar(deVista === 6, `   a los 5 minutos deja de preguntar (${deVista} preguntas en total)`);

    const dormir = (oculta) => m.evaluate((oculta) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (oculta ? "hidden" : "visible") });
      document.dispatchEvent(new Event("visibilitychange"));
    }, oculta);
    await dormir(true);
    cocina.estados[suFolio] = "listo";
    await dejarPasar(30);
    revisar(cocina.consultas.length === deVista, "   con el teléfono apagado no pregunta");
    await dormir(false);
    await m.waitForTimeout(150);
    revisar(cocina.consultas.length === deVista + 1 && /va a tu mesa/.test(await selloAhora()), `   al prenderlo se pone al día («${await selloAhora()}»)`);

    await ventana(m).getByRole("button", { name: "Cerrar" }).tap();
    await dejarPasar(30);
    revisar(cocina.consultas.length === deVista + 1, "   con la ventana cerrada tampoco pregunta");
    cocina.estados[suFolio] = "entregado";
    await tuPedido(m).tap();
    await m.waitForTimeout(150);
    const alFinal = cocina.consultas.length;
    await dejarPasar(30);
    revisar(/Servido/.test(await selloAhora()) && cocina.consultas.length === alFinal, "   y lo que ya se sirvió no se vuelve a preguntar");
    await otro.close();
  }

  console.log("4. Si algo sale mal");
  restaurante.modo = "caido";
  await agregar(p, "cocteles", "Camarón");
  await p.locator("[data-hoja-platillo]").getByText("Mediano").tap();
  await p.locator("[data-confirmar-platillo]").tap();
  await asentar(p);
  await tuPedido(p).tap();
  await asentar(p);
  await enviar(p).tap();
  const alerta = ventana(p).locator("[data-mensaje-pedido]");
  await alerta.filter({ hasText: /./ }).waitFor();
  revisar(/mesero/.test(await texto(alerta)), `   sin internet dice qué hacer («${await texto(alerta)}»)`);
  revisar(await ventana(p).locator(".linea").count() === 1 && await enviar(p).isEnabled(), "   el pedido sigue ahí y se puede reintentar");
  restaurante.modo = "lento";
  await enviar(p).tap();
  await ventana(p).locator("[data-enviar-mesero]").tap({ force: true });   // un segundo toque, con prisa
  await ventana(p).locator(".comanda").nth(1).waitFor();
  revisar(restaurante.pedidos.length === 3 && restaurante.pedidos[1].folio === restaurante.pedidos[2].folio, `   reintentar lleva el mismo folio, y el doble toque no lo manda dos veces (${restaurante.pedidos.length - 1} envíos)`);
  await ventana(p).getByRole("button", { name: "Cerrar" }).tap();
  await asentar(p);
  restaurante.modo = "mesa";
  await agregar(p, "entradas", "Empanada Brisas");
  await tuPedido(p).tap();
  await asentar(p);
  await enviar(p).tap();
  await alerta.filter({ hasText: /./ }).waitFor();
  revisar(/escanea/.test(await texto(alerta)), `   si el código de la mesa ya cambió: «${await texto(alerta)}»`);
  await ventana(p).getByRole("button", { name: "Cerrar" }).tap();
  await asentar(p);

  console.log("5. Llamar al mesero y pedir la cuenta");
  const llamada = p.locator("[data-dialogo-llamada]");
  restaurante.modo = "caido";
  await llamar(p).tap();
  await asentar(p);
  await llamada.getByRole("button", { name: "Que venga mi mesero" }).tap();
  await llamada.locator("[role=alert]").filter({ hasText: /./ }).waitFor();
  revisar(await llamada.evaluate((d) => d.open), `   si no se pudo, la hoja se queda y lo dice («${await texto(llamada.locator("[role=alert]"))}»)`);
  restaurante.modo = "bien";
  await llamada.getByRole("button", { name: "Que venga mi mesero" }).tap();
  await p.waitForFunction(() => !document.querySelector("[data-dialogo-llamada]").open);
  await asentar(p);
  revisar(restaurante.llamadas.at(-1).motivo === "mesero" && restaurante.llamadas.at(-1).mesa === 4, "   el aviso llega con la mesa");
  revisar(/avisamos/i.test(await texto(llamar(p))), `   el mismo botón lo confirma («${await texto(llamar(p))}»)`);
  revisar(/avisamos/i.test(await texto(p.locator("[data-anuncio-pedido]"))), "   y el lector de pantalla lo dice en voz alta");
  await llamar(p).tap();
  await asentar(p);
  const cuantas = restaurante.llamadas.length;
  const otraVez = llamada.locator("[data-motivo=mesero]");
  revisar(await otraVez.isDisabled(), `   no se puede llamar dos veces seguidas («${await texto(otraVez)}»)`);
  await llamada.getByRole("button", { name: "La cuenta, por favor" }).tap();
  await p.waitForFunction(() => !document.querySelector("[data-dialogo-llamada]").open);
  revisar(restaurante.llamadas.length === cuantas + 1 && restaurante.llamadas.at(-1).motivo === "cuenta", "   pero sí pedir la cuenta");
  revisar(p.errores.length === 0, `   sin errores de JavaScript (${p.errores.join("; ") || "ninguno"})`);

  console.log("6. El pedido de la mesa y el de tu casa no se revuelven");
  revisar(await p.evaluate(() => localStorage.getItem("brisas-pedido")) === null, "   lo de la mesa no toca el pedido a domicilio");
  const otra = await abrir(ctx, QR);
  revisar(/\$98/.test(await texto(tuPedido(otra))), "   si vuelves a escanear el QR, tu pedido sigue ahí");
  await tuPedido(otra).tap();
  await asentar(otra);
  revisar(await ventana(otra).locator(".comanda").count() === 2, "   y lo que ya pediste también");
  await ventana(otra).getByRole("button", { name: /No estoy en el restaurante/ }).tap();
  await otra.waitForSelector("[data-carta][data-origen]");
  await otra.waitForFunction(() => !document.documentElement.classList.contains("en-mesa"));
  revisar(!(await visible(otra, "[data-letrero-mesa]")) && await visible(otra, ".encabezado__accion"), "   «No estoy en el restaurante» regresa a la carta de siempre");
  const mesa9 = await abrir(ctx, QR.replace("mesa=4", "mesa=9"));
  revisar(/Mesa 9/i.test(await texto(mesa9.locator("[data-letrero-mesa]"))) && !/\$/.test(await texto(tuPedido(mesa9))), "   en otra mesa se empieza en blanco");
  await ctx.close();

  console.log("7. Sin QR, o con uno mal hecho, la carta es la de siempre");
  for (const [cual, url] of [["sin QR", CARTA], ["mesa=abc", `${CARTA}?sucursal=cubitos&mesa=abc&codigo=7kq2m`], ["sin código", `${CARTA}?sucursal=cubitos&mesa=4`], ["otra sucursal", `${CARTA}?sucursal=centro&mesa=4&codigo=7kq2m`]]) {
    ctx = await navegador.newContext(CELULAR);
    await preparar(ctx, abrirRestaurante());
    p = await abrir(ctx, url);
    revisar(!(await visible(p, "[data-letrero-mesa]")) && !(await barra(p).isVisible()) && await visible(p, ".encabezado__accion") && await visible(p, ".whatsapp-flotante"), `   ${cual}`);
    await ctx.close();
  }

  console.log("8. Con la carta de respaldo (Supabase caído)");
  ctx = await navegador.newContext(CELULAR);
  restaurante = abrirRestaurante();
  await preparar(ctx, restaurante, { conSupabase: false });
  p = await abrir(ctx, QR);
  await agregar(p, "entradas", "Empanada de camarón");
  await tuPedido(p).tap();
  await asentar(p);
  await enviar(p).tap();
  await ventana(p).locator("[data-mensaje-pedido]").filter({ hasText: /enséñale/ }).waitFor();
  revisar(restaurante.pedidos.length === 0, "   no manda un pedido a medias: pide enseñarle la pantalla al mesero");
  await ctx.close();

  console.log("9. Con teclado, y en otras pantallas");
  ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 } });
  await preparar(ctx, abrirRestaurante());
  p = await abrir(ctx, QR);
  await llamar(p).focus();
  await p.keyboard.press("Enter");
  await asentar(p);
  revisar(await p.evaluate(() => document.querySelector("[data-dialogo-llamada]").contains(document.activeElement)), "   Enter abre la hoja y el foco entra");
  await p.keyboard.press("Escape");
  await asentar(p);
  revisar(await p.evaluate(() => document.activeElement.matches("[data-abrir-llamada]")), "   Escape la cierra y el foco regresa");
  await ctx.close();
  for (const [ancho, alto] of [[320, 640], [390, 844], [844, 390], [820, 1180], [1280, 800]]) {
    ctx = await navegador.newContext({ viewport: { width: ancho, height: alto }, hasTouch: true });
    await preparar(ctx, abrirRestaurante());
    p = await abrir(ctx, QR);
    await agregar(p, "parrilladas", "Tierra y mar");
    const m = await p.evaluate(() => {
      const botones = [...document.querySelectorAll("[data-barra-mesa] button")];
      return {
        seSale: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        cortados: botones.filter((b) => b.scrollWidth > b.clientWidth + 1).length,
        altos: botones.map((b) => Math.round(b.getBoundingClientRect().height)),
        dentro: botones.every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }),
      };
    });
    revisar(m.seSale === 0 && m.cortados === 0 && m.dentro && Math.min(...m.altos) >= 44, `   ${ancho}×${alto}: la barra cabe y se puede tocar (altos ${m.altos.join(" y ")}px)`);
    await ctx.close();
  }

  await navegador.close();
  console.log(fallas ? `\n${fallas} cosa(s) por corregir` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
