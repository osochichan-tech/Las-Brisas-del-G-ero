// El cobro completo con navegadores: el teléfono de la mesa, el del mesero, la tableta de la barra y el panel del dueño,
// contra el servidor y la base del laboratorio. Cada quien entra con su aparato vinculado.
//   node cobro.mjs [carpeta de capturas]
import { mkdirSync } from "node:fs";
import { chromium, conectarTelefono, LAB, sql } from "./aparatos.mjs";
import { api, BARRA, caja, CERVEZA, comio, descuadres, DUENO, EMPANADA, enLa, limpia, llama, MESERO, paga, pagosDe, pide, sirve, tablero, toca, TORRE, YA_HAY_OTRA_CUENTA, YA_PASO_RATO } from "./restaurante.mjs";

const FOTOS = process.argv[2] ?? "../vistas/cobro-real";
mkdirSync(FOTOS, { recursive: true });
const PAGINA = "http://localhost:8765"; // la rama
const EN_VIVO = "http://localhost:8766"; // la carta de antes del cobro (a0adbcf): la que puede tener guardada un teléfono

const b = await chromium.launch();
const red = (que) => fetch(`${LAB}/__red?${que}`);
let mal = 0;

const texto = async (l) => (await l.first().innerText()).replace(/\s+/g, " ").trim();
const espera = (l, estado = "visible", timeout = 5000) => l.first().waitFor({ state: estado, timeout }).then(() => true, () => false);
/** Espera a que el texto diga algo: así no hay que adivinar cuánto tarda. */
async function dice(l, que, ms = 5000) {
  for (const fin = Date.now() + ms; Date.now() < fin; await new Promise((r) => setTimeout(r, 60))) if (que.test(await texto(l).catch(() => ""))) return true;
  return false;
}

async function abrir({ w, h, cookies = "", url }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true });
  c.setDefaultTimeout(7000); c.setDefaultNavigationTimeout(30_000);
  await c.addInitScript(() => localStorage.setItem("brisas-sucursal", "cubitos"));
  if (cookies) await c.addCookies(cookies.split("; ").map((x) => ({ name: x.slice(0, x.indexOf("=")), value: x.slice(x.indexOf("=") + 1), url: LAB })));
  else await conectarTelefono(c);
  const p = await c.newPage();
  p.errores = [];
  p.on("pageerror", (e) => p.errores.push(e.message));
  p.on("console", (m) => m.type() === "error" && !/^Failed to load resource/.test(m.text()) && p.errores.push(m.text()));
  p.on("response", (r) => { // 401 en auth/session: un aparato vinculado no tiene cuenta. Los 409 y 500 al guardar los provoca esta prueba
    const que = `${r.status()} ${new URL(r.url()).pathname}`;
    if (r.status() >= 400 && !/^(401 .*auth\/session|(409|500) .*admin\/tablero|503 \/__vivo)$/.test(que)) p.errores.push(que);
  });
  await p.goto(url);
  return p;
}

const foto = (p, nombre) => p.screenshot({ path: `${FOTOS}/${nombre}.png` });

/** Las pantallas del restaurante. Cada una dice dónde buscar lo de una mesa. */
async function delMesero(mesa) {
  const p = await abrir({ w: 820, h: 1180, cookies: MESERO, url: `${LAB}/mesas` });
  p.suya = p.locator("li[data-tipo]").filter({ hasText: new RegExp(`Mesa ${mesa}(?!\\d)`) });
  p.placa = p.locator("button[data-aviso]").filter({ hasText: new RegExp(`^(Mesa )?${mesa}(?!\\d)`) });
  p.hoja = p.getByRole("dialog");
  await p.placa.first().waitFor();
  return p;
}
async function deLaBarra(mesa) {
  const p = await abrir({ w: 1180, h: 820, cookies: BARRA, url: `${LAB}/barra` });
  const cuentas = p.getByRole("region", { name: "Cuentas" });
  // La que apenas piden sale en "Por atender"; con "Ya voy", o si pagan entre varios, en "Cuentas"
  p.suya = p.locator("main li").filter({ hasText: new RegExp(`Mesa ${mesa}(?!\\d)`) }).filter({ has: p.getByRole("button", { name: /^(Cobrar|Regresarles) \$/ }) });
  p.sinPedir = cuentas.getByRole("button", { name: `Cobrar la mesa ${mesa}`, exact: true });
  p.deshacer = cuentas.getByRole("button", { name: new RegExp(`^Deshacer el pago de .* de la mesa ${mesa}$`) });
  p.hoja = p.getByRole("dialog");
  await p.getByRole("region", { name: "Por atender" }).waitFor();
  return p;
}
async function delDueno() {
  const p = await abrir({ w: 1280, h: 900, cookies: DUENO, url: `${LAB}/admin` });
  await p.getByRole("button", { name: /^Caja/ }).or(p.getByRole("link", { name: /^Caja/ })).first().tap();
  p.cubitos = p.locator("[aria-label='Lo que entró hoy en Cubitos']");
  await p.cubitos.waitFor();
  p.pago = (mesa) => p.cubitos.locator("details li").filter({ hasText: new RegExp(`Mesa ${mesa}(?!\\d)`) });
  p.verPagos = async () => { if (!(await p.cubitos.locator("details").evaluate((d) => d.open))) await p.cubitos.locator("summary").tap(); };
  return p;
}
async function telefono(mesa, pagina = PAGINA) {
  const p = await abrir({ w: 390, h: 844, url: `${pagina}/carta.html?${new URLSearchParams(enLa(mesa))}` });
  await p.locator("[data-carta][data-origen]").waitFor({ timeout: 20_000 });
  p.pedido = p.locator("[data-dialogo-pedido]");
  p.cuenta = p.locator("[data-dialogo-cuenta]");
  p.pedir = async (...platillos) => {
    for (const nombre of platillos) await p.locator(".renglon").filter({ has: p.getByText(nombre, { exact: true }) }).locator("[data-agregar-platillo]").first().tap();
    await p.locator("[data-barra-pedido]").tap(); await p.waitForTimeout(400);
    await p.pedido.getByRole("button", { name: "Enviar a mi mesero" }).tap();
    await p.pedido.locator(".comanda [data-sello]").first().waitFor();
    const [{ id }] = await sql`select o.id from orders o join mesas m on m.id = o.mesa_id where m.numero = ${mesa} and m.sucursal = 'cubitos' order by o.id desc limit 1`;
    return { id };
  };
  p.pedirLaCuenta = async () => {
    if (await p.pedido.isVisible()) { await p.pedido.getByRole("button", { name: "Cerrar" }).tap(); await p.waitForTimeout(400); }
    await p.locator("[data-abrir-llamada]").tap(); await p.waitForTimeout(300);
    await p.locator("[data-dialogo-llamada]").getByRole("button", { name: "La cuenta, por favor" }).tap();
  };
  p.pagada = () => espera(p.cuenta.getByText("Pagada", { exact: true }), "visible", 14_000);
  return p;
}

const partes = {
  async "Hay wifi, pero no internet"(ver) {
    await comio(5, [CERVEZA, 1]);
    const mesero = await delMesero(5);
    const guardar = (r) => r.request().method() === "POST";
    const anotados = async (ms) => { for (const fin = Date.now() + ms; Date.now() < fin; await mesero.waitForTimeout(100)) { const filas = await pagosDe(5); if (filas.length) return filas; } return []; };

    // El teléfono cree que tiene red, así que no espera a que vuelva: manda la petición y falla
    await mesero.route("**/_api/admin/tablero*", (r) => (guardar(r) ? r.abort() : r.continue()));
    await mesero.placa.first().tap(); await mesero.hoja.getByRole("button", { name: "Cobrar $48" }).tap();
    await mesero.hoja.getByRole("button", { name: "Ya pagó $48" }).tap();
    ver(await espera(mesero.getByText("No se guardó. Revisa el internet."), "visible", 12_000), "lo intenta tres veces y dice que no se guardó");
    ver((await dice(mesero.placa, /\$48/)) && (await pagosDe(5)).length === 0, "y la mesa sigue debiendo: no se da por cobrada");

    // Con mala señal es peor: la petición se queda colgada, ni llega ni falla
    let veces = 0;
    await mesero.unroute("**/_api/admin/tablero*");
    await mesero.route("**/_api/admin/tablero*", (r) => (guardar(r) && ++veces === 1 ? undefined : r.continue()));
    await mesero.getByRole("button", { name: "Reintentar" }).tap();
    const filas = await anotados(12_000);
    ver(filas.length === 1 && filas[0].cerrado, `si se queda colgada no espera para siempre: la manda otra vez (${veces} intentos)`);
    return [mesero];
  },

  async "En efectivo: se pide en el teléfono y se cobra en la barra"(ver) {
    const [tel, mesero, barra, dueno] = await Promise.all([telefono(1), delMesero(1), deLaBarra(1), delDueno()]);
    await sirve(await tel.pedir("Torre de mariscos", "Empanada de camarón"));
    await tel.pedirLaCuenta();
    ver(await dice(tel.cuenta, /Tu cuenta \$308/), "el teléfono dice cuánto es: $308");
    await tel.cuenta.getByRole("button", { name: /En efectivo/ }).tap();
    await tel.cuenta.getByText("$500", { exact: true }).tap();
    await tel.cuenta.getByRole("button", { name: "Pedir la cuenta" }).tap();
    ver(await espera(tel.cuenta.getByText("Tu mesero va a tu mesa con $192 de cambio.")), "y qué sigue");
    ver(await dice(mesero.suya, /pide la cuenta.*\$308.*Paga con \$500, son \$192 de cambio/), "el mesero sabe cuánto cambio llevar");
    ver(await dice(barra.suya, /Torre de mariscos.*Empanada.*Total \$308.*Paga con \$500/), "la cuenta llega completa a la barra");
    ver(/pide la cuenta/i.test(await texto(mesero.placa)), "y la mesa lo dice en el plano");
    await foto(barra, "1-barra"); await foto(mesero, "1-mesero"); await foto(tel, "1-telefono");

    await barra.suya.getByRole("button", { name: "Cobrar $308" }).tap();
    ver(await dice(barra.hoja, /Cambio \$192/), "la barra ya ve el cambio, sin escribir nada");
    await barra.waitForTimeout(500); await foto(barra, "2-cobrar");
    const t = Date.now();
    await barra.hoja.getByRole("button", { name: "Ya pagó $308" }).tap();
    ver(await dice(mesero.placa, /libre/i), `la mesa se libera en la pantalla del mesero (${Date.now() - t} ms)`);
    ver(await espera(mesero.suya, "detached"), "y ya no le sale que pide la cuenta");
    ver(await tel.pagada(), `el teléfono dice «Pagada» (${Date.now() - t} ms)`);
    ver(await dice(dueno.cubitos, /Efectivo \$\d/), "al dueño le aparece sin recargar");
    await dueno.verPagos();
    ver(await dice(dueno.pago(1), /Efectivo.*Cobró: Tableta de la barra.*\$308/), `con quién lo cobró: «${await texto(dueno.pago(1))}»`);
    await foto(tel, "3-pagada"); await foto(dueno, "3-dueno");

    await barra.deshacer.first().tap();
    ver((await dice(mesero.placa, /\$308/)) && (await espera(barra.suya)), "«Deshacer» la vuelve a abrir en la barra y con el mesero");
    await tel.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); // ya pagada deja de preguntar, hasta que vuelven a ver el teléfono
    ver(await dice(tel.cuenta, /Ya pedimos tu cuenta.*\$192 de cambio/), "y en el teléfono, con lo mismo que había dicho");
    ver(await dice(dueno.pago(1), /Lo quitó: Tableta de la barra/), `el dueño ve quién lo quitó: «${await texto(dueno.pago(1))}»`);
    await foto(dueno, "4-quitado");
    const [fila] = await pagosDe(1);
    ver(fila.quitado && fila.monto === 308 && fila.cobrado_por === "Tableta de la barra", "en la base el pago sigue ahí, marcado como quitado");
    return [tel, mesero, barra, dueno];
  },

  async "Por transferencia: el dueño pone su cuenta y el mesero revisa"(ver) {
    const [tel, mesero, dueno] = await Promise.all([telefono(2), delMesero(2), delDueno()]);
    const papel = dueno.locator("[aria-label='Para recibir transferencias']");
    await papel.getByLabel("Banco").fill("Banco de prueba");
    await papel.getByLabel(/CLABE/).fill("032 180 000 118 359 718"); // el último número está mal
    await papel.getByLabel("A nombre de").fill("Restaurante de prueba");
    await papel.getByRole("button", { name: "Guardar" }).tap();
    ver(await dice(papel, /Revísala con la app del banco/), "si la CLABE tiene un número mal, no la deja guardar");
    ver((await caja()).banco === null, "y no se guardó");
    await papel.getByLabel(/CLABE/).fill("032 180 000 118 359 719");
    await papel.getByRole("button", { name: "Guardar" }).tap();
    ver(await espera(dueno.getByText("Listo: los clientes ya pueden pagar por transferencia")), "bien escrita, sí");

    await sirve(await tel.pedir("Empanada de camarón"));
    await tel.pedirLaCuenta();
    await tel.cuenta.getByRole("button", { name: /Por transferencia/ }).tap();
    ver(await dice(tel.cuenta, /032 180 000 118 359 719.*Banco de prueba.*Restaurante de prueba.*Mesa 2/), "el teléfono da la cuenta del dueño y el concepto");
    await tel.waitForTimeout(300); await foto(tel, "5-transferencia");
    await tel.cuenta.getByRole("button", { name: "Ya hice la transferencia" }).tap();
    ver(await dice(mesero.suya, /Dice que ya transfirió: revisa la app del banco/), "el mesero sabe que tiene que revisar el banco");
    ver((await pagosDe(2)).length === 0, "que lo diga el teléfono no cuenta como pago");
    await mesero.suya.getByRole("button", { name: "Cobrar" }).tap();
    await mesero.hoja.getByRole("button", { name: "Ya pagó $48" }).tap();
    ver(await tel.pagada(), "cuando el mesero lo confirma, el teléfono dice «Pagada»");
    await dueno.verPagos();
    ver(await dice(dueno.pago(2), /Transferencia.*Cobró: Teléfono de Juan/), "y el dueño ve que fue por transferencia");
    return [tel, mesero, dueno];
  },

  async "Entre varios: dos teléfonos, el mesero y la barra"(ver) {
    const [uno, dos, mesero, barra] = await Promise.all([telefono(3), telefono(3), delMesero(3), deLaBarra(3)]);
    await sirve(await uno.pedir("Torre de mariscos"));
    await sirve(await dos.pedir("Empanada de camarón"));
    await uno.pedirLaCuenta(); await dos.pedirLaCuenta();
    ver((await dice(uno.cuenta, /Tu cuenta \$308/)) && (await dice(dos.cuenta, /Tu cuenta \$308/)), "los dos teléfonos ven la cuenta de toda la mesa");
    await uno.cuenta.getByRole("button", { name: /Con tarjeta en tu mesa|terminal|en tu mesa/i }).first().tap();
    ver(await dice(mesero.suya, /pide la cuenta.*(terminal|tarjeta)/i), `al mesero: «${await texto(mesero.suya).catch(() => "")}»`);

    await mesero.placa.first().tap();
    await mesero.hoja.getByRole("button", { name: "Cobrar $308" }).tap();
    await mesero.hoja.getByRole("button", { name: "Pagan entre varios" }).tap();
    await mesero.hoja.getByText("Efectivo", { exact: true }).tap();
    await mesero.hoja.getByRole("button", { name: "Ya pagó $154" }).tap();
    ver(await dice(barra.suya, /Ya dieron \$154, faltan \$154/), "lo que recibe el mesero se ve en la barra");
    await foto(barra, "6-varios");
    await barra.suya.getByRole("button", { name: "Cobrar $154" }).tap();
    await barra.hoja.getByText("Tarjeta", { exact: true }).tap();
    await barra.hoja.getByRole("button", { name: "Ya pagó $154" }).tap();
    ver(await dice(mesero.placa, /libre/i), "y con lo que recibe la barra se completa: la mesa queda libre");
    ver((await uno.pagada()) && (await uno.cuenta.isVisible()), "el teléfono que pidió la cuenta dice «Pagada»");
    const filas = await pagosDe(3);
    ver(JSON.stringify(filas.map((f) => [f.cobrado_por, f.metodo, f.monto, f.cerrado])) === JSON.stringify([["Teléfono de Juan", "efectivo", 154, true], ["Tableta de la barra", "terminal", 154, true]]), "en la base, cada pago con quien lo recibió");

    // Otra ronda. Uno ya dio su parte, y entonces el mesero quita la torre, que nunca llegó: ahora sobran $106
    const ronda = await comio(3, [TORRE, 1], [EMPANADA, 1]); await llama(3, "cuenta", { como: "efectivo", con: 500 });
    await toca(MESERO, paga(3, 154)); await toca(MESERO, { tipo: "corregir", id: ronda.id, cantidades: [0, 1] });
    ver((await dice(barra.suya, /Ya dieron \$154, sobran \$106/)) && !/Paga con/.test(await texto(barra.suya)), `si la cuenta baja cuando ya habían dado, la barra no inventa un cambio: «${await texto(barra.suya).catch(() => "")}»`);
    await barra.suya.getByRole("button", { name: "Regresarles $106" }).tap();
    ver(await dice(barra.hoja, /Dieron de más \$106.*Regrésales \$106/), "y al abrirla explica qué hacer");
    await foto(barra, "6-de-mas");
    await barra.hoja.getByRole("button", { name: "Quitar $154" }).tap();
    await barra.hoja.getByRole("button", { name: "Ya pagó $48" }).tap();
    ver((await dice(mesero.placa, /libre/i)) && (await pagosDe(3)).filter((f) => f.cerrado).at(-1).monto === 48, "se anota lo correcto y la cuenta se cierra en $48");
    return [uno, dos, mesero, barra];
  },

  async "La página que hoy está en vivo, con el servidor nuevo"(ver) {
    // Primero se sube el servidor y luego la página: en medio, la de antes tiene que seguir sirviendo
    const [tel, mesero, barra] = await Promise.all([telefono(4, EN_VIVO), delMesero(4), deLaBarra(4)]);
    const pedido = await tel.pedir("Empanada de camarón");
    ver(await dice(mesero.suya, /Empanada de camarón.*\$48/), "se puede pedir");
    await sirve(pedido);
    await tel.pedirLaCuenta();
    ver(await dice(mesero.suya, /Mesa 4 pide la cuenta.*\$48/), "y pedir la cuenta");
    ver(await dice(barra.suya, /Total \$48/), "que también llega a la barra");
    await barra.suya.getByRole("button", { name: "Cobrar $48" }).tap();
    await barra.hoja.getByRole("button", { name: "Ya pagó $48" }).tap();
    ver(await dice(mesero.placa, /libre/i), "se cobra igual");
    return [tel, mesero, barra];
  },
};

// Lo que descompone la red de todos va después, y de uno en uno
const conProblemas = {
  async "El mesero y la barra tocan «Ya pagó» al mismo tiempo"(ver) {
    await comio(5, [CERVEZA, 1]);
    const [mesero, barra] = await Promise.all([delMesero(5), deLaBarra(5)]);
    await mesero.placa.first().tap(); await mesero.hoja.getByRole("button", { name: "Cobrar $48" }).tap();
    await barra.sinPedir.tap();
    await Promise.all([mesero, barra].map((p) => p.hoja.getByRole("button", { name: "Ya pagó $48" }).waitFor()));
    await red("demora=300");
    // evaluate y no tap: tap espera a que la hoja termine de abrir, y para entonces el otro ya cobró
    await Promise.all([mesero, barra].map((p) => p.hoja.getByRole("button", { name: "Ya pagó $48" }).evaluate((boton) => boton.click())));
    await mesero.waitForTimeout(1500); await red("corte=no");
    const filas = await pagosDe(5);
    ver(filas.length === 1 && filas[0].monto === 48, `se anota uno solo (lo cobró: ${filas[0]?.cobrado_por})`);
    ver((await mesero.getByText("No se guardó").count()) + (await barra.getByText("No se guardó").count()) === 0, "y a nadie le sale error");
    ver((await dice(mesero.placa, /libre/i)) && (await espera(barra.deshacer)), "las dos pantallas quedan iguales");
    return [mesero, barra];
  },

  async "Se va el internet justo al cobrar"(ver) {
    await comio(6, [CERVEZA, 2]);
    const mesero = await delMesero(6);
    const abrirCobro = async () => { await mesero.placa.first().tap(); await mesero.hoja.getByRole("button", { name: "Cobrar $96" }).tap(); };
    await abrirCobro();
    await mesero.context().setOffline(true);
    await mesero.hoja.getByRole("button", { name: "Ya pagó $96" }).tap();
    ver(await dice(mesero.placa, /libre/i, 1500), "sin internet, el toque se ve de inmediato");
    ver((await pagosDe(6)).length === 0, "pero todavía no llega al servidor");
    ver(await espera(mesero.getByText(/Sin conexión.*No cierres esta pantalla: puede haber algo sin guardar/)), "y la pantalla avisa que no hay conexión, y que no la cierren");
    await foto(mesero, "7-sin-internet");
    await mesero.context().setOffline(false);
    let filas = []; for (let i = 0; i < 80 && !filas.length; i++) { await mesero.waitForTimeout(100); filas = await pagosDe(6); }
    ver(filas.length === 1 && filas[0].cerrado, "al volver se manda solo, una vez");

    // Ahora el internet está, pero el servidor falla: tres intentos y lo dice
    await mesero.getByRole("button", { name: "Deshacer" }).tap().catch(() => {});
    if (!(await dice(mesero.placa, /\$96/, 3000))) await api(DUENO, "POST", "admin/tablero", { sucursal: "cubitos", accion: { tipo: "quitarPago", id: filas[0].id } });
    await dice(mesero.placa, /\$96/);
    await abrirCobro(); await red("falla=3");
    await mesero.hoja.getByRole("button", { name: "Ya pagó $96" }).tap();
    ver(await espera(mesero.getByText("No se guardó. Revisa el internet."), "visible", 12_000), "si el servidor falla tres veces, lo dice");
    ver(await dice(mesero.placa, /\$96/), "y la mesa vuelve a deber: no se da por cobrada");
    await mesero.getByRole("button", { name: "Reintentar" }).tap();
    ver(await dice(mesero.placa, /libre/i), "«Reintentar» la cobra");
    await mesero.waitForTimeout(600); // en la pantalla se ve antes de que llegue al servidor
    ver((await pagosDe(6)).filter((f) => !f.quitado).length === 1, "una sola vez");
    return [mesero];
  },

  async "El servidor dice que no, y por qué"(ver) {
    await comio(7, [CERVEZA, 1]);
    const [barra, dueno] = await Promise.all([deLaBarra(7), delDueno()]);
    const cobrar = async () => { await barra.sinPedir.tap(); await barra.hoja.getByRole("button", { name: "Ya pagó $48" }).tap(); await espera(barra.deshacer); };
    await cobrar();
    await red("corte=si"); // la pantalla de la barra deja de recibir avisos…
    const otro = await pide(7, [CERVEZA, 3]); // …y en esa mesa ya se sentaron otros
    await barra.deshacer.first().tap();
    ver(await espera(barra.getByText(YA_HAY_OTRA_CUENTA)), "si ya hay otra cuenta en esa mesa, lo explica");
    ver((await barra.getByRole("button", { name: "Reintentar" }).count()) === 0, "sin ofrecer «Reintentar»: no serviría de nada");
    ver(await espera(barra.sinPedir), "y la pantalla se pone al día: ya sale lo que pidieron los nuevos");
    await foto(barra, "8-no-se-puede");
    ver((await pagosDe(7))[0].cerrado, "la cuenta de antes sigue cobrada");
    await red("corte=no");

    // Pasó un rato: la barra ya no puede, el dueño sí
    await sirve(otro); await dice(barra.locator("body"), /\$144/);
    await barra.sinPedir.tap(); await barra.hoja.getByRole("button", { name: "Ya pagó $144" }).tap(); await barra.deshacer.first().waitFor();
    for (const [tabla, columna] of [["orders", "paid_at"], ["pagos", "cerrado_at"]]) await sql`update ${sql(tabla)} set ${sql(columna)} = ${sql(columna)} - interval '16 minutes' where ${sql(columna)} is not null`;
    await barra.deshacer.first().tap();
    ver(await espera(barra.getByText(YA_PASO_RATO)), "a los 15 minutos le dice a la barra que ya solo el dueño");
    ver(await espera(barra.deshacer, "detached"), "y le quita el botón");
    await dueno.reload(); await dueno.getByRole("button", { name: /^Caja/ }).or(dueno.getByRole("link", { name: /^Caja/ })).first().tap(); await dueno.cubitos.waitFor();
    await dueno.verPagos();
    await dueno.getByRole("button", { name: "Quitar el pago de $144 de la mesa 7" }).tap();
    ver(await espera(dueno.getByText("La mesa 7 de Cubitos debe otra vez $144. Cóbrala de nuevo en Mesas.")), "el dueño sí la puede regresar, desde su caja");
    ver((await tablero()).pagos.length === 0 && (await espera(barra.sinPedir)), "y la barra la vuelve a tener por cobrar");
    return [barra, dueno];
  },
};

const escrito = {};
async function correr(nombre, probar) {
  const renglones = [`\n${nombre}`];
  const ver = (bien, que) => { if (!bien) mal++; renglones.push(`${bien ? "✓" : "✗"} ${que}`); };
  try {
    const paginas = await probar(ver);
    const raros = paginas.flatMap((p) => p.errores);
    ver(raros.length === 0, `sin errores en la consola ${[...new Set(raros)].join(" | ").slice(0, 400)}`);
    await Promise.all(paginas.map((p) => p.context().close()));
  } catch (error) { ver(false, `se detuvo: ${error.message.split("\n").slice(0, 4).join(" ")}`); }
  escrito[nombre] = renglones.join("\n");
}

await limpia(); await red("corte=no");
const { SOLO = "" } = process.env; // SOLO="internet" corre nada más las partes que digan eso
const deEstas = (cuales) => Object.entries(cuales).filter(([nombre]) => nombre.includes(SOLO));
const fila = deEstas(partes);
await Promise.all([0, 1, 2, 3].map(async () => { for (let x = fila.shift(); x; x = fila.shift()) await correr(...x); }));
const mesasMal = await descuadres(); await limpia();
for (const x of deEstas(conProblemas)) { await correr(...x); await red("corte=no"); }
for (const nombre of [...Object.keys(partes), ...Object.keys(conProblemas)]) if (escrito[nombre]) console.log(escrito[nombre]);

mesasMal.push(...(await descuadres()));
if (mesasMal.length) mal++;
console.log(`\n${mesasMal.length ? "✗" : "✓"} en todas las cuentas cerradas, lo que se pagó es lo que se pidió ${mesasMal.length ? JSON.stringify(mesasMal) : ""}`);
await b.close(); await sql.end();
console.log(mal ? `\n${mal} por corregir` : "\nTodo bien");
process.exit(mal ? 1 : 0);
