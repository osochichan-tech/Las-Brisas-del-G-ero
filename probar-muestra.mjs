// La muestra completa, como la usaría alguien: se pide en el teléfono, lo confirma el mesero, cada quien prepara lo suyo,
// se paga de las cuatro formas y le llega al dueño. Uso: node probar-muestra.mjs [anotar]
// "anotar" vuelve a escribir muestra/archivos.json con los archivos de la carta que de verdad se usan.
import { createRequire } from "node:module";
import { existsSync, writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");

const FOTOS = "../vistas/demo-";
const b = await chromium.launch();
const usados = new Set(["pago.html"]);
let mal = 0;

const texto = async (l) => (await l.innerText()).replace(/\s+/g, " ").trim();
const espera = (l, estado = "visible") => l.first().waitFor({ state: estado, timeout: 5000 }).then(() => true, () => false);

async function abrir(w, h, dpr = 1) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true });
  c.setDefaultTimeout(6000); c.setDefaultNavigationTimeout(30_000);
  const p = await c.newPage();
  p.errores = [];
  p.on("pageerror", (e) => p.errores.push(e.message));
  p.on("console", (m) => m.type() === "error" && p.errores.push(m.text()));
  p.on("request", (r) => {
    const u = new URL(r.url());
    if (u.host !== "localhost:8791") p.errores.push("sale a internet: " + r.url().slice(0, 100));
    else if (u.pathname.startsWith("/carta/")) usados.add(decodeURIComponent(u.pathname.slice(7)));
  });
  await p.goto("http://localhost:8791/index.html");
  for (const cual of ["cliente", "mesero", "cocina", "barra", "dueno"]) p[cual] = p.frameLocator(`#${cual}`);
  await p.cliente.locator("[data-carta][data-origen]").waitFor({ timeout: 20_000 });
  await p.mesero.locator("li[data-tipo]").first().waitFor({ timeout: 20_000 });
  await p.waitForTimeout(500);

  p.foto = (n) => p.screenshot({ path: `${FOTOS}${n}.png` });
  p.ir = async (cual) => { await p.locator(`nav [value="${cual}"]`).tap(); await p.waitForTimeout(350); };
  p.punto = (cual) => p.locator(`nav [value="${cual}"]`).getAttribute("data-nuevo").then((x) => x !== null);
  p.suya = p.mesero.locator("li[data-tipo]").filter({ hasText: "Mesa 7" });
  p.pedido = p.cliente.locator("[data-dialogo-pedido]");
  p.cuenta = p.cliente.locator("[data-dialogo-cuenta]");
  // La carta se vuelve a cargar al regresar de pagar: por eso se busca su marco cada vez
  p.pedir = async (...platillos) => {
    for (const nombre of platillos) await p.frame({ url: /carta\.html/ }).locator(".renglon").filter({ hasText: nombre }).locator("[data-agregar-platillo]").first().tap();
    await p.cliente.locator("[data-barra-pedido]").tap();
    await p.waitForTimeout(500);
    await p.pedido.getByRole("button", { name: "Enviar a mi mesero" }).tap();
    await p.pedido.locator(".comanda [data-sello]").first().waitFor();
    await p.waitForTimeout(300);
  };
  p.pedirCuenta = async () => {
    await p.pedido.getByRole("button", { name: "Pedir la cuenta" }).tap();
    await p.waitForTimeout(500);
  };
  return p;
}

const partes = {
  async "Pedir, preparar y pagar en efectivo"(ver) {
    const p = await abrir(1366, 820);
    await p.foto("1");
    ver((await p.cliente.locator("[data-carta]").getAttribute("data-origen")) !== "respaldo", "la carta es la de verdad");
    await p.pedir("Torre de mariscos", "Empanada de camarón");
    const sello = p.pedido.locator(".comanda [data-sello]").first();
    ver(await espera(p.suya), `le llega al mesero: ${await texto(p.suya)}`);
    await p.foto("2");
    ver(/confirmar/i.test(await texto(sello)), `el teléfono dice «${await texto(sello)}»`);

    await p.suya.getByRole("button", { name: "Mandar a cocina y barra" }).tap(); await p.waitForTimeout(700);
    ver(/preparación/.test(await texto(sello)), `cambia al momento: «${await texto(sello)}»`);
    ver((await p.punto("cocina")) && (await p.punto("barra")), "las pestañas Cocina y Barra avisan que hay algo nuevo");
    const papel = (de) => de.locator("section[data-estacion] li").filter({ hasText: "Mesa 7" }).filter({ has: de.getByRole("button") });
    ver(/Prepárala en la barra/.test(await texto(p.suya)), "y al mesero le queda lo que falta preparar en la barra, que es la misma persona");
    await p.ir("barra");
    ver((await espera(papel(p.barra))) && !/Empanada/.test(await texto(papel(p.barra))), "la barra solo ve la Torre");
    await papel(p.barra).getByRole("button", { name: "Ya la entregué" }).tap(); await p.waitForTimeout(700);
    ver(/preparación/.test(await texto(sello)) && (await p.suya.count()) === 0, "quien la prepara la lleva; falta la cocina, así que el teléfono sigue igual");
    await p.ir("cocina");
    ver((await espera(papel(p.cocina))) && !/Torre/.test(await texto(papel(p.cocina))), "la cocina solo ve la empanada");
    await papel(p.cocina).getByRole("button", { name: "Ya está" }).tap(); await p.waitForTimeout(700);
    ver(/va a tu mesa/i.test(await texto(sello)), `y al terminar: «${await texto(sello)}»`);
    ver((await p.punto("mesero")) && (await p.punto("barra")), "avisa en Mesero y en Barra: puede estar en cualquiera de las dos");
    await p.ir("mesero"); ver(/Recógela en la cocina/.test(await texto(p.suya)), "y dice a dónde ir"); await p.suya.getByRole("button", { name: "Ya la entregué" }).tap(); await p.waitForTimeout(400);

    // La cuenta, desde la barra de abajo del teléfono
    await p.pedido.getByRole("button", { name: "Cerrar" }).tap(); await p.waitForTimeout(400);
    await p.cliente.locator("[data-abrir-llamada]").tap(); await p.waitForTimeout(300);
    await p.cliente.locator("[data-dialogo-llamada]").getByRole("button", { name: "La cuenta, por favor" }).tap(); await p.waitForTimeout(500);
    ver(/Tu cuenta \$308/.test(await texto(p.cuenta)), "el teléfono dice cuánto es: $308");
    await p.foto("4");
    await p.cuenta.getByRole("button", { name: /En efectivo/ }).tap();
    await p.cuenta.getByText("$500", { exact: true }).tap();
    await p.cuenta.getByRole("button", { name: "Pedir la cuenta" }).tap();
    ver(await espera(p.cuenta.getByText("Tu mesero va a tu mesa con $192 de cambio.")), "y qué sigue");
    ver(/pide la cuenta.*Paga con \$500, son \$192 de cambio/.test(await texto(p.suya)), `al mesero le llega: ${await texto(p.suya)}`);
    ver(await p.punto("barra"), "a la barra también le llega la cuenta");
    await p.foto("5");

    await p.ir("barra");
    const cuentas = p.barra.getByRole("region", { name: "Cuentas" });
    const cuentaMesa7 = p.barra.locator("main li").filter({ hasText: "Mesa 7" }).filter({ hasText: "Pidió la cuenta" });
    ver(/Torre de mariscos.*Empanada.*Total \$308.*Paga con \$500/.test(await texto(cuentaMesa7)), "la cuenta de la mesa 7 aparece completa en la barra");
    await p.foto("6");
    await cuentaMesa7.getByRole("button", { name: "Cobrar $308" }).tap(); await p.waitForTimeout(500);
    const hoja = p.barra.getByRole("dialog");
    ver(/Cambio \$192/.test(await texto(hoja)), "al cobrar ya viene escogido con cuánto paga, y el cambio");
    await p.foto("7");
    await hoja.getByRole("button", { name: "Ya pagó $308" }).tap();
    ver(await espera(p.cuenta.getByText("Pagada", { exact: true })), "en cuanto la barra cobra, el teléfono dice «Pagada»");
    await p.waitForTimeout(500); await p.foto("8");
    ver(await p.punto("dueno"), "y la pestaña del dueño avisa");
    await p.ir("dueno");
    ver(/Efectivo \$1,909/.test(await texto(p.dueno.locator("main"))), "en la caja del dueño ya están esos $308 (de $1,601 a $1,909)");
    await p.foto("9");

    await p.ir("barra");
    await cuentas.getByRole("button", { name: "Deshacer el pago de $308 de la mesa 7" }).tap(); await p.waitForTimeout(500);
    ver((await espera(cuentaMesa7)) && (await espera(p.cuenta.getByText("Ya pedimos tu cuenta"))), "si se equivocaron, «Deshacer» la vuelve a abrir en todos lados");
    await p.ir("dueno");
    ver(/Efectivo \$1,601/.test(await texto(p.dueno.locator("main"))), "y la caja lo descuenta");
    await p.dueno.getByText("Ver los 8 pagos").first().tap();
    ver(await espera(p.dueno.getByText("Lo quitó: Tableta de la barra")), "pero el pago quitado no desaparece: el dueño lo ve tachado, y quién lo quitó");
    await p.foto("10");
    // La mesa 7 debe otra vez. Los que comieron ahí antes ya se fueron: su cuenta no se puede volver a abrir encima
    await p.dueno.getByRole("button", { name: /^Quitar el pago de .* de la mesa 7$/ }).first().tap();
    ver((await espera(p.dueno.getByText("En esa mesa ya hay otra cuenta abierta"))) && (await p.dueno.getByText(/^Lo quitó:/).count()) === 1, "una cuenta de antes no se revuelve con la que está abierta: lo explica");
    await p.foto("10-b");
    return p;
  },

  async "Con tarjeta, desde el celular"(ver) {
    const p = await abrir(390, 844, 2);
    await p.pedir("Empanada de camarón");
    await p.pedirCuenta(); await p.foto("tel-1");
    await p.cuenta.getByRole("button", { name: /desde aquí/ }).tap();
    ver((await espera(p.cliente.getByText("$48"))) && (await espera(p.cliente.getByText("Mesa 7"))), "se abre la página de pago (simulada) con lo que debes");
    ver((await p.frame({ url: /pago\.html/ }).locator("input").count()) === 0, "sin ningún campo para escribir una tarjeta");
    await p.foto("tel-2");
    await p.cliente.getByRole("button", { name: "Rechazaron la tarjeta" }).tap();
    ver(await espera(p.cuenta.getByText(/No pasó el pago/)), "si la rechazan, regresa a la cuenta y lo dice");
    ver(/Mesa 7/i.test(await texto(p.cliente.locator("header").first())), "el teléfono se acuerda de su mesa");
    await p.waitForTimeout(500); await p.foto("tel-3");
    await p.cuenta.getByRole("button", { name: /desde aquí/ }).tap();
    await p.cliente.getByRole("button", { name: "El pago pasó" }).tap();
    ver(await espera(p.cuenta.getByText("Pagada", { exact: true })), "si pasa, la carta dice «Pagada»");
    await p.waitForTimeout(500); await p.foto("tel-4");
    await p.ir("mesero");
    const aviso = p.mesero.locator("li[data-tipo=llamada]").filter({ hasText: "Mesa 7" });
    ver(/ya pagó.*\$48 desde su celular/.test(await texto(aviso)), `al mesero nada más se le avisa: ${await texto(aviso)}`);
    await p.foto("tel-5");
    await aviso.getByRole("button", { name: "Enterado" }).tap();
    ver(await espera(aviso, "detached"), "y lo quita con «Enterado»");
    await p.ir("dueno");
    ver(/Tarjeta desde el celular \$48/.test(await texto(p.dueno.locator("main"))), "el dueño lo ve aparte de la terminal");
    await p.foto("tel-6");
    return p;
  },

  async "Por transferencia y entre varios"(ver) {
    const p = await abrir(1180, 800);
    await p.pedir("Torre de mariscos");
    await p.pedirCuenta();
    await p.cuenta.getByRole("button", { name: /Por transferencia/ }).tap(); await p.waitForTimeout(400);
    ver(/000 000 000 000 000 000.*Mesa 7/.test(await texto(p.cuenta)), "da una CLABE de mentira (puros ceros) y el concepto");
    await p.cuenta.getByRole("button", { name: "Copiar la CLABE" }).tap();
    ver(await espera(p.cuenta.getByText(/^Copiada$|Mantén el dedo/)), `copiar responde: «${await texto(p.cuenta.locator("[data-copiada]"))}»`);
    await p.cuenta.getByRole("button", { name: "Ya hice la transferencia" }).tap();
    ver(await espera(p.suya.filter({ hasText: "Dice que ya transfirió: revisa la app del banco" })), "el mesero sabe que hay que revisar el banco");

    // La pagan entre dos: uno en efectivo y otro con tarjeta
    await p.suya.filter({ hasText: "pide la cuenta" }).getByRole("button", { name: "Cobrar" }).tap(); await p.waitForTimeout(500);
    const hoja = p.mesero.getByRole("dialog");
    await hoja.getByRole("button", { name: "Pagan entre varios" }).tap();
    await hoja.getByText("Efectivo", { exact: true }).tap();
    await hoja.getByRole("button", { name: "Ya pagó $130" }).tap();
    ver((await espera(p.cuenta.getByText("Ya dieron $130 de $260"))), "el teléfono dice cuánto falta");
    ver(/Falta \$130.*Efectivo \$130/.test(await texto(hoja)), "y el mesero también");
    await p.foto("11");
    await p.waitForTimeout(1300); // el botón dice "Anotado" un momento
    await hoja.getByText("Tarjeta", { exact: true }).tap();
    await hoja.getByRole("button", { name: "Ya pagó $130" }).tap();
    ver(await espera(p.cuenta.getByText("Pagada", { exact: true })), "con el segundo se completa");

    // Lo que el dueño no tiene listo no se ofrece
    await p.ir("dueno");
    await p.dueno.getByRole("button", { name: "Ya no ofrecerlo" }).tap(); await p.waitForTimeout(500);
    ver(await espera(p.dueno.getByLabel("CLABE, los 18 números")), "el dueño puede dejar de ofrecer transferencias");
    await p.foto("12");
    await p.cuenta.getByRole("button", { name: "Cerrar" }).tap(); await p.waitForTimeout(400);
    await p.pedido.getByRole("button", { name: "Cerrar" }).tap().catch(() => {});
    await p.waitForTimeout(300);
    await p.pedir("Empanada de camarón"); await p.pedirCuenta();
    ver(!/Por transferencia/.test(await texto(p.cuenta)) && /En efectivo/.test(await texto(p.cuenta)), "y al teléfono ya no le sale esa forma");

    // Lo que en la muestra no se puede, se explica
    await p.ir("mesero");
    await p.mesero.getByRole("button", { name: "Menú" }).tap(); await p.mesero.getByRole("link", { name: "Códigos QR" }).tap(); await p.waitForTimeout(600);
    await p.mesero.getByRole("button", { name: /Imprimir/ }).tap(); await p.waitForTimeout(200);
    ver((await p.locator("header [role=status]").innerText()).startsWith("Aquí no se puede imprimir"), "imprimir explica que aquí no se puede");
    await p.mesero.getByRole("button", { name: "Menú" }).tap(); await p.mesero.getByRole("link", { name: "Panel del dueño" }).tap(); await p.waitForTimeout(500);
    await p.mesero.getByRole("link", { name: "WhatsApp" }).first().tap(); await p.waitForTimeout(200);
    ver((await p.locator("header [role=status]").innerText()).includes("WhatsApp"), "WhatsApp también lo explica");
    return p;
  },
};

// Todo lo que la carta puede llegar a pedir, en otras pantallas
for (const [w, h, dpr] of [[393, 740, 3], [393, 740, 2], [760, 900, 1], [820, 1180, 2], [1024, 768, 2], [932, 430, 3], [1920, 1000, 2], [320, 560, 1]]) {
  partes[`En ${w}×${h} a ${dpr}x`] = async (ver) => {
    const p = await abrir(w, h, dpr);
    const carta = p.frame({ url: /carta\.html/ });
    await p.foto(`${w}-${dpr}`);
    if (w < 1088) { await p.ir("mesero"); await p.foto(`${w}-${dpr}-mesero`); await p.ir("cliente"); }
    for (let y = 0; y < 16; y++) { await carta.evaluate((k) => scrollTo(0, (document.body.scrollHeight * k) / 15), y); await p.waitForTimeout(80); }
    for (const nombre of ["Torre de mariscos", "De atún rasurado"]) {
      const renglon = carta.locator(".renglon").filter({ hasText: nombre }).first();
      if (await renglon.count()) { await renglon.locator("button").first().click().catch(() => {}); await p.waitForTimeout(350); await p.keyboard.press("Escape"); }
    }
    ver((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, "no se sale de lado");
    // Las pestañas de arriba: que quepan los cinco nombres
    ver(await p.locator("nav button").evaluateAll((bs) => bs.every((x) => x.scrollWidth <= x.clientWidth)), "los nombres de las pestañas caben");
    return p;
  };
}

const fila = Object.entries(partes); const escrito = {};
const turno = async () => {
  for (let x = fila.shift(); x; x = fila.shift()) {
    const [nombre, probar] = x; const renglones = [nombre];
    const ver = (bien, que) => { if (!bien) mal++; renglones.push(`${bien ? "✓" : "✗"}   ${que}`); };
    try {
      const p = await probar(ver);
      ver(p.errores.length === 0, `sin errores ${[...new Set(p.errores)].join(" | ")}`);
      await p.context().close();
    } catch (error) { ver(false, `se detuvo: ${error.message.split("\n").slice(0, 3).join(" ")}`); }
    escrito[nombre] = renglones.join("\n");
  }
};
await Promise.all([turno(), turno(), turno()]);
for (const nombre of Object.keys(partes)) console.log(escrito[nombre]);

if (process.argv[2] === "anotar" || !existsSync("muestra/archivos.json")) {
  writeFileSync("muestra/archivos.json", JSON.stringify([...usados].filter((f) => !/^(carta|pago)\.html$/.test(f)).sort(), null, 1));
  console.log("archivos de la carta:", usados.size);
}
await b.close();
console.log(mal ? `\n${mal} por corregir` : "\nTodo bien");
