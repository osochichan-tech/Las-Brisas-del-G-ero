/* =============================================================
   carta-cuenta.js — Pedir la cuenta y decir cómo se va a pagar

   Uso (con el servidor local corriendo en el puerto 8765):
     node pruebas/carta-cuenta.js

   Igual que en carta-mesa.js, el restaurante es de mentira: Playwright
   intercepta las llamadas y contesta. No se cobra nada ni se escribe
   ninguna tarjeta: esta página nunca las pide.
   ============================================================= */

const { chromium } = require("playwright");

const CARTA = "http://localhost:8765/carta.html";
const QR = `${CARTA}?sucursal=cubitos&mesa=2&codigo=7kq2m`;
const CELULAR = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const PAGOS = "http://localhost:8765/pagos-de-mentira";   // la página de la empresa de cobros

let fallas = 0;

// Cada sección usa su propio teléfono, así que pueden ir varias a la vez. Lo que
// revisa cada una se junta y se escribe completo, para que no salga revuelto.
const secciones = [];
const seccion = (nombre, probar) => secciones.push({ nombre, probar });

async function correr(cuantasALaVez) {
  const fila = [...secciones];
  const turno = async () => {
    for (let s = fila.shift(); s; s = fila.shift()) {
      const renglones = [s.nombre];
      const revisar = (condicion, descripcion) => {
        renglones.push(`${condicion ? "✓" : "✗"}    ${descripcion}`);
        if (!condicion) fallas++;
      };
      await s.probar(revisar).catch((error) => revisar(false, `se detuvo: ${error.message.split("\n")[0]}`));
      s.escrito = renglones.join("\n");
    }
  };
  await Promise.all(Array.from({ length: cuantasALaVez }, turno));
  for (const s of secciones) console.log(s.escrito);
}

const LINEAS = [
  { cantidad: 1, nombre: "Caldos · Cazuela de mariscos", tamano: null, precio: 185, nota: "" },
  { cantidad: 1, nombre: "Mojarras · Al mojo de ajo", tamano: null, precio: 210, nota: "" },
  { cantidad: 2, nombre: "Aguas · Horchata", tamano: "Jarra", precio: 105, nota: "" },
];
const BANCO = { banco: "Banco de ejemplo", clabe: "0".repeat(18), titular: "Quien reciba el dinero" };

/* ---------- El restaurante de mentira ---------- */

const abrirRestaurante = (cuenta) => ({
  cuenta: { falta: 605, pagado: 0, lineas: LINEAS, pedida: null, transferencia: BANCO, enLinea: true, ...cuenta },
  modo: "bien",          // "bien", "viejo" (todavía no sabe mandar la cuenta) o "caido"
  llamadas: [], pagos: [], lecturas: 0,
  contestar(ruta) {
    const peticion = ruta.request();
    const cual = new URL(peticion.url()).pathname.split("/").at(-1);
    const responder = (status, datos) => ruta.fulfill({ status, contentType: "application/json", body: JSON.stringify(datos) });
    if (this.modo === "caido") return ruta.abort();
    if (cual === "cuenta") {
      this.lecturas++;
      return this.modo === "viejo" ? ruta.fulfill({ status: 404, body: "Not found" }) : responder(200, this.cuenta);
    }
    const cuerpo = peticion.postDataJSON();
    if (cual === "llamada") {
      this.llamadas.push(cuerpo);
      if (cuerpo.motivo === "cuenta") this.cuenta.pedida = { como: cuerpo.como ?? null, con: cuerpo.con ?? null };
      return responder(200, { ok: true });
    }
    if (cual === "pagar") {
      this.pagos.push(cuerpo);
      return cuerpo.monto === this.cuenta.falta ? responder(200, { url: PAGOS }) : responder(409, { error: "cuenta" });
    }
    return responder(200, { pedidos: [] });
  },
  pagada() { Object.assign(this.cuenta, { falta: 0, pagado: 605, lineas: [], pedida: null }); },
});

const texto = async (lugar) => (await lugar.textContent()).replace(/\s+/g, " ").trim();
const asentar = (p) => p.waitForTimeout(500);   // que terminen de subir o bajar las hojas
const hoja = (p) => p.locator("[data-dialogo-cuenta]");
const titulo = (p) => texto(hoja(p).locator("h2"));
const tocar = (p, nombre) => hoja(p).getByRole("button", { name: nombre }).tap();
const abierta = (p) => hoja(p).evaluate((d) => d.open);

let navegador;

async function sentarse(restaurante, opciones = CELULAR) {
  const ctx = await navegador.newContext(opciones);
  ctx.setDefaultTimeout(6000);
  await ctx.route("**/*.supabase.co/**", (r) => r.abort());
  await ctx.route("**/_api/mesa/**", (r) => restaurante.contestar(r));
  await ctx.route(PAGOS, (r) => r.fulfill({ contentType: "text/html", body: "<title>Pagos</title><h1>La empresa de cobros</h1>" }));
  const p = await ctx.newPage();
  p.errores = [];
  p.on("pageerror", (e) => p.errores.push(e.message));
  await p.goto(QR);
  await p.waitForSelector("[data-carta][data-origen]", { timeout: 15000 });
  return p;
}

async function pedirLaCuenta(p) {
  await p.locator("[data-abrir-llamada]").tap();
  await p.locator("[data-dialogo-llamada]").getByRole("button", { name: "La cuenta, por favor" }).tap();
  await p.waitForFunction(() => !document.querySelector("[data-dialogo-llamada]").open);
  await asentar(p);
}

seccion("1. ¿Cómo vas a pagar? En efectivo", async (revisar) => {
  const restaurante = abrirRestaurante();
  const p = await sentarse(restaurante);
  await pedirLaCuenta(p);
  revisar(await abierta(p) && (await titulo(p)) === "¿Cómo vas a pagar?", `se abre la hoja («${await titulo(p)}»)`);
  revisar(/Tu cuenta \$605/.test(await texto(hoja(p))), "dice cuánto es");
  revisar(restaurante.llamadas.length === 0, "todavía no le avisa a nadie: primero dices cómo");
  const formas = await hoja(p).locator("[data-como]:visible strong").allTextContents();
  revisar(formas.join("|") === "En efectivo|Con tarjeta|Por transferencia|Con tarjeta, desde aquí", `formas de pagar: ${formas.join("; ")}`);
  revisar(await hoja(p).locator("input").evaluateAll((campos) => campos.every((c) => !/tarjeta|card|cvv|cc-/i.test(`${c.name} ${c.id} ${c.autocomplete}`))), "y en ningún lado se escribe una tarjeta");
  await hoja(p).getByText("Ver lo que pidieron").tap();
  const detalle = await texto(hoja(p).locator("[data-lineas-cuenta]"));
  revisar(/1 Caldos Cazuela de mariscos \$185/.test(detalle) && /2 Aguas Horchata Jarra \$210/.test(detalle), "se puede revisar lo que pidieron");

  await tocar(p, /En efectivo/);
  const billetes = (await hoja(p).locator("[data-billetes] label").allTextContents()).map((t) => t.trim());
  revisar(billetes.join("|") === "Justo|$650|$700|$1,000|Otro", `ofrece los billetes que alcanzan (${billetes.join("; ")})`);
  await hoja(p).getByText("$700", { exact: true }).tap();
  await tocar(p, "Pedir la cuenta");
  await hoja(p).getByText(/de cambio/).waitFor();
  revisar(JSON.stringify(restaurante.llamadas) === JSON.stringify([{ sucursal: "cubitos", mesa: 2, codigo: "7kq2m", motivo: "cuenta", como: "efectivo", con: 700 }]), "al restaurante le llega cómo y con cuánto");
  revisar((await titulo(p)) === "Ya pedimos tu cuenta" && /con \$95 de cambio/.test(await texto(hoja(p))), "y a ti qué sigue: «Tu mesero va a tu mesa con $95 de cambio.»");
  revisar(await p.evaluate(() => document.querySelector("[data-dialogo-cuenta]").contains(document.activeElement)), "el foco no se pierde");
  await hoja(p).getByRole("button", { name: "Cerrar" }).tap();
  await asentar(p);
  revisar(/Ya pedimos tu cuenta/.test(await texto(p.locator("[data-abrir-llamada]"))), "al cerrar, el botón de abajo lo confirma");
  await pedirLaCuenta(p);
  revisar((await titulo(p)) === "Ya pedimos tu cuenta" && restaurante.llamadas.length === 1, "si la abres otra vez, sigue pedida (no se manda dos veces)");
  revisar(p.errores.length === 0, `sin errores de JavaScript (${p.errores.join("; ") || "ninguno"})`);
  await p.context().close();
});

seccion("2. Cambiar de idea", async (revisar) => {
  const restaurante = abrirRestaurante({ pedida: { como: "efectivo", con: 700 } });
  const p = await sentarse(restaurante);
  await pedirLaCuenta(p);
  await tocar(p, "Pagar de otra forma");
  revisar((await titulo(p)) === "¿Cómo vas a pagar?", "se puede escoger otra forma");
  const foco = await p.evaluate(() => document.activeElement.id);
  revisar(foco === "titulo-cuenta", `y el foco pasa al título, porque ese botón ya no está (${foco || "se perdió"})`);
  await tocar(p, /En efectivo/);
  await tocar(p, "Pedir la cuenta");
  await hoja(p).getByText(/a cobrarte/).waitFor();
  revisar(restaurante.llamadas.at(-1).como === "efectivo" && restaurante.llamadas.at(-1).con === null, "decir con cuánto es opcional");
  await tocar(p, "Pagar de otra forma");
  await tocar(p, /En efectivo/);
  await hoja(p).getByText("Otro", { exact: true }).tap();
  await hoja(p).getByLabel(/Cuánto/).fill("500");
  await tocar(p, "Pedir la cuenta");
  const aviso = await texto(hoja(p).locator("[role=alert]"));
  revisar(/alcanza/.test(aviso) && restaurante.llamadas.length === 1, `con menos de lo que es, avisa («${aviso}»)`);
  await hoja(p).getByLabel(/Cuánto/).fill("800 pesos");
  await tocar(p, "Pedir la cuenta");
  await hoja(p).getByText(/de cambio/).waitFor();
  revisar(restaurante.llamadas.at(-1).con === 800, "otra cantidad: de «800 pesos» se queda con el número");
  await tocar(p, "Pagar de otra forma");
  await hoja(p).locator("[data-como=terminal]").tap();
  await hoja(p).getByText(/con la terminal/).waitFor();
  revisar(restaurante.llamadas.at(-1).como === "terminal" && restaurante.llamadas.at(-1).con === null, "con tarjeta: un toque y va la terminal");
  await p.context().close();
});

seccion("3. Por transferencia, y cuando la cobran", async (revisar) => {
  const restaurante = abrirRestaurante();
  const p = await sentarse(restaurante);
  await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await pedirLaCuenta(p);
  await tocar(p, /Por transferencia/);
  const datos = await texto(hoja(p).locator("[data-paso=transferencia] dl"));
  revisar(datos === "CLABE 000 000 000 000 000 000 Banco Banco de ejemplo A nombre de Quien reciba el dinero Concepto Mesa 2", `da los datos («${datos}»)`);
  await tocar(p, "Copiar la CLABE");
  await hoja(p).getByText("Copiada").waitFor();
  revisar((await p.evaluate(() => navigator.clipboard.readText())) === BANCO.clabe, "la copia sin espacios, como la piden los bancos");
  revisar(restaurante.llamadas.length === 0, "todavía no avisa: falta que la hagas");
  await tocar(p, "Ya hice la transferencia");
  await hoja(p).getByText(/Van a revisar/).waitFor();
  revisar(restaurante.llamadas.at(-1).como === "transferencia" && !/pagada/i.test(await titulo(p)), `avisa, pero no la da por pagada («${await titulo(p)}»)`);

  restaurante.pagada();
  await hoja(p).getByText("Pagada", { exact: true }).waitFor({ timeout: 8000 });
  revisar((await titulo(p)) === "Tu cuenta ya está pagada" && /\$605/.test(await texto(hoja(p).locator("[data-paso=pagada]"))), `al cobrarla cambia solo, sin tocar nada («${await titulo(p)}»)`);
  revisar(/pagada/i.test(await texto(hoja(p).locator("[data-anuncio-cuenta]"))), "y el lector de pantalla lo dice en voz alta");
  const lecturas = restaurante.lecturas;
  await p.waitForTimeout(5500);
  revisar(restaurante.lecturas === lecturas, "ya pagada, deja de preguntar");
  await hoja(p).getByRole("button", { name: "Cerrar" }).tap();
  await asentar(p);
  await pedirLaCuenta(p);
  revisar((await titulo(p)) === "Tu cuenta ya está pagada", "si la abres para enseñarla, ahí sigue");
  revisar(p.errores.length === 0, `sin errores de JavaScript (${p.errores.join("; ") || "ninguno"})`);
  await p.context().close();
});

seccion("4. Con tarjeta, desde el celular", async (revisar) => {
  const restaurante = abrirRestaurante();
  const p = await sentarse(restaurante);
  await pedirLaCuenta(p);
  await tocar(p, /desde aquí/);
  await p.waitForURL(PAGOS);
  revisar(JSON.stringify(restaurante.pagos) === JSON.stringify([{ sucursal: "cubitos", mesa: 2, codigo: "7kq2m", monto: 605 }]), "se abre la página de la empresa de cobros, con el monto que viste");
  await p.goto(`${CARTA}?cuenta=aprobada`);
  await hoja(p).getByText("¿Cómo vas a pagar?").waitFor();
  revisar(await hoja(p).getByText("Pagada", { exact: true }).isHidden(), "aunque la dirección diga «aprobada», manda lo que sabe el restaurante");
  restaurante.pagada();
  await p.goto(`${CARTA}?cuenta=aprobada`);
  await hoja(p).getByText("Pagada", { exact: true }).waitFor();
  revisar(!p.url().includes("cuenta"), "cuando el restaurante ya lo sabe, dice «Pagada»");
  await p.context().close();
});

seccion("5. Si el pago no pasa, o la cuenta cambia", async (revisar) => {
  const restaurante = abrirRestaurante({ pedida: { como: "efectivo", con: null } });   // antes había dicho que en efectivo
  const p = await sentarse(restaurante);
  await p.goto(`${CARTA}?cuenta=rechazada`);
  const alerta = hoja(p).locator("[role=alert]");
  await alerta.filter({ hasText: /./ }).waitFor();
  revisar(/No pasó/.test(await texto(alerta)), `lo dice («${await texto(alerta)}»)`);
  revisar((await titulo(p)) === "¿Cómo vas a pagar?", `y deja escoger otra vez («${await titulo(p)}»)`);
  await asentar(p);
  restaurante.cuenta.falta = 653;
  await tocar(p, /desde aquí/);
  await hoja(p).getByText(/acaba de cambiar/).waitFor();
  await hoja(p).getByText("$653").waitFor();
  revisar(p.url().startsWith(CARTA), "si pidieron algo más, no cobra la de antes: enseña la nueva");
  await p.context().close();
});

seccion("6. Pagan entre varios, sin banco ni pagos en línea", async (revisar) => {
  const p = await sentarse(abrirRestaurante({ falta: 305, pagado: 300, transferencia: null, enLinea: false }));
  await pedirLaCuenta(p);
  revisar(/Falta \$305/.test(await texto(hoja(p))) && /Ya dieron \$300 de \$605/.test(await texto(hoja(p))), "dice lo que falta y lo que ya dieron");
  revisar(await hoja(p).locator("[data-como]:visible").count() === 2, "solo salen las formas que sí hay");
  await p.context().close();
});

for (const [n, modo, cuenta, que] of [[7, "viejo", {}, "el restaurante todavía no manda la cuenta"], [8, "bien", { falta: 0, pagado: 850 }, "no hay nada anotado"]]) {
  seccion(`${n}. Si ${que}`, async (revisar) => {
    const restaurante = abrirRestaurante(cuenta);
    restaurante.modo = modo;
    const p = await sentarse(restaurante);
    await pedirLaCuenta(p);
    revisar(!(await abierta(p)), "no se abre una hoja vacía (ni enseña lo que pagaron los de antes)");
    revisar(restaurante.llamadas.length === 1 && restaurante.llamadas[0].motivo === "cuenta" && /Ya pedimos tu cuenta/.test(await texto(p.locator("[data-abrir-llamada]"))), "le avisa al mesero, como siempre");
    await p.context().close();
  });
}

seccion("9. Sin internet", async (revisar) => {
  const restaurante = abrirRestaurante();
  const p = await sentarse(restaurante);
  await pedirLaCuenta(p);
  restaurante.modo = "caido";
  await hoja(p).locator("[data-como=terminal]").tap();
  const alerta = hoja(p).locator("[role=alert]");
  await alerta.filter({ hasText: /./ }).waitFor();
  revisar(/seña/.test(await texto(alerta)), `dice qué hacer («${await texto(alerta)}»)`);
  revisar((await titulo(p)) === "¿Cómo vas a pagar?" && /Te llevan la terminal/.test(await texto(hoja(p).locator("[data-como=terminal]"))), "y se queda donde estaba, listo para intentar otra vez");
  await p.context().close();
});

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [820, 1180], [1280, 800]]) {
  seccion(`10. En ${width}×${height}`, async (revisar) => {
    const p = await sentarse(abrirRestaurante(), { viewport: { width, height }, hasTouch: true });
    await pedirLaCuenta(p);
    for (const forma of [null, "efectivo", "transferencia"]) {
      if (forma) await hoja(p).locator(`[data-como=${forma}]`).tap();
      const m = await hoja(p).evaluate(async (d) => {
        await Promise.all(d.getAnimations({ subtree: true }).map((a) => a.finished));   // que termine de deslizarse
        const cajas = [...d.querySelectorAll("button, label.opcion, summary")].filter((b) => b.offsetParent).map((b) => b.getBoundingClientRect());
        const { top, bottom } = d.getBoundingClientRect();
        return { seSale: d.scrollWidth - d.clientWidth, lado: Math.min(...cajas.flatMap((c) => [c.width, c.height])), dentro: top >= 0 && bottom <= innerHeight + 1 };
      });
      revisar(m.seSale <= 0 && m.lado >= 43.5 && m.dentro, `«${await titulo(p)}» cabe y se puede tocar (lo más chico, ${Math.round(m.lado)}px)`);
      if (forma) await tocar(p, "Pagar de otra forma");
    }
    await p.context().close();
  });
}

(async () => {
  navegador = await chromium.launch();
  await correr(4);
  await navegador.close();
  console.log(fallas ? `\n${fallas} cosa(s) por corregir` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
