// En el restaurante, quien atiende las mesas es también quien está en la barra. Aquí una sola persona hace todo el
// servicio con un solo aparato: primero con la tableta de la barra y luego con el teléfono en la mano.
//   node una-persona.mjs [carpeta de capturas]
import { mkdirSync } from "node:fs";
import { chromium, LAB, sql } from "./aparatos.mjs";
import { BARRA, CERVEZA, COCINA, descuadres, EMPANADA, limpia, llama, MESERO, pagosDe, parte, pide, tablero, toca, TORRE } from "./restaurante.mjs";

const FOTOS = process.argv[2] ?? "../vistas/una-persona";
mkdirSync(FOTOS, { recursive: true });
const b = await chromium.launch();
let mal = 0;
const ver = (bien, que) => { if (!bien) mal++; console.log(`${bien ? "✓" : "✗"} ${que}`); };
const texto = async (l) => (await l.first().innerText()).replace(/\s+/g, " ").trim();
const espera = (l, estado = "visible", timeout = 5000) => l.first().waitFor({ state: estado, timeout }).then(() => true, () => false);
const boton = (l, name) => l.getByRole("button", { name });
const foto = (p, nombre) => p.screenshot({ path: `${FOTOS}/${nombre}.png` });

/** Un aparato vinculado, no la cuenta del dueño. Cuenta cuántas veces suena el timbre. */
async function abrir(llave, w, h, ruta) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true });
  c.setDefaultTimeout(6000);
  await c.addCookies([{ name: llave.slice(0, llave.indexOf("=")), value: llave.slice(llave.indexOf("=") + 1), url: LAB }]);
  await c.addInitScript(() => { window.sonidos = 0; const o = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { window.sonidos++; return o.call(this); }; });
  const p = await c.newPage();
  p.errores = [];
  p.on("pageerror", (e) => p.errores.push(e.message));
  p.on("console", (m) => m.type() === "error" && !/^Failed to load resource/.test(m.text()) && p.errores.push(m.text()));
  await p.goto(LAB + ruta);
  await p.locator("h1").tap(); // el navegador no deja sonar nada antes del primer toque
  p.atender = (mesa) => p.getByRole("region", { name: "Por atender" }).locator("li[data-tipo]").filter({ hasText: new RegExp(`Mesa ${mesa}(?!\\d)`) });
  p.papel = (mesa) => p.locator("section[data-estacion] li").filter({ hasText: new RegExp(`Mesa ${mesa}(?!\\d)`) }).filter({ has: p.getByRole("button") });
  p.placa = (mesa) => p.locator("button[data-aviso]").filter({ hasText: new RegExp(`^(Mesa )?${mesa}(?!\\d)`) });
  p.cuentas = p.getByRole("region", { name: "Cuentas" });
  /** Si suena durante lo que se haga. */
  p.suena = async (hacer) => { const antes = await p.evaluate(() => sonidos); await hacer(); await p.waitForTimeout(400); return (await p.evaluate(() => sonidos)) > antes; };
  return p;
}
const titulo = async (p, que) => { for (let i = 0; i < 50; i++) { if (que.test(await p.title())) return true; await p.waitForTimeout(60); } return false; };

await limpia();
const cocina = await abrir(COCINA, 1180, 820, "/cocina");

console.log("1. Con la tableta que se queda en la barra");
const barra = await abrir(BARRA, 1180, 820, "/barra");
await barra.getByText("Todo atendido.").waitFor();
ver((await texto(barra.locator("main"))).includes("Nada por preparar. Lo que mandes a la barra se cuelga aquí."), "sin nada pendiente, dice qué va a salir en cada lado");
await barra.waitForTimeout(900); await foto(barra, "1-vacia");

let orden;
ver(await barra.suena(async () => { orden = await pide(4, [TORRE, 1], [EMPANADA, 2]); await barra.atender(4).waitFor(); }), "cuando una mesa pide, suena en la barra");
ver(await titulo(barra, /^\(1\) Barra de Cubitos/), `y la pestaña del navegador lleva la cuenta: «${await barra.title()}»`);
ver((await cocina.papel(4).count()) + (await barra.papel(4).count()) === 0, "todavía no se cuelga: falta confirmarla");
ver(!(await barra.suena(async () => { await boton(barra.atender(4), "Mandar a cocina y barra").tap(); await barra.papel(4).waitFor(); })), "la confirma ahí mismo; se cuelga lo de la barra, sin volver a sonarle a quien la acaba de mandar");
ver(await espera(cocina.papel(4)) && !/Torre/.test(await texto(cocina.papel(4))) && !/Empanada/.test(await texto(barra.papel(4))), "y a cada lado le llega solo lo suyo");
ver((await barra.atender(4).count()) === 0, "lo que cuelga de la barra no se repite en «Por atender»");
await foto(barra, "2-colgada");

await boton(barra.papel(4), "Ya la entregué").tap();
ver(await espera(barra.papel(4), "detached") && await espera(barra.getByText("La mesa 4 ya tiene lo de la barra")), "quien la prepara la lleva: con un toque se descuelga y queda entregada");
ver((await tablero()).comandas[0].partes.find((p) => p.estacion === "barra").estado === "entregado", "en el servidor también");
await boton(barra, "Deshacer").tap();
ver(await espera(barra.papel(4)), "«Deshacer» la vuelve a colgar");
await boton(barra.papel(4), "Ya la entregué").tap(); await barra.papel(4).waitFor({ state: "detached" });

ver(await barra.suena(async () => { await boton(cocina.papel(4), "Ya está").tap(); await barra.atender(4).waitFor(); }) && /Recógela en la cocina.*2 .*Empanada/.test(await texto(barra.atender(4))), `cuando la cocina termina, suena y dice a dónde ir: «${await texto(barra.atender(4))}»`);
await boton(barra.atender(4), "Ya la entregué").tap();
ver(await espera(barra.atender(4), "detached") && (await tablero()).comandas[0].estado === "entregado", "y la entrega sin salir de esa pantalla");

ver(await barra.suena(async () => { await llama(2, "mesero"); await barra.atender(2).waitFor(); }) && /te llama/.test(await texto(barra.atender(2))), "si una mesa llama, también suena en la barra");
await llama(4, "cuenta", { como: "efectivo", con: 500 }); await barra.atender(4).waitFor();
ver(/Mesa 2/.test(await texto(barra.locator("li[data-tipo]"))), "quien llama sale antes que la cuenta");
ver(/Torre de mariscos \$260.*Empanada de camarón \$96.*Total \$356.*Paga con \$500, son \$144 de cambio/.test(await texto(barra.atender(4))), `la cuenta sale con todo lo que pidieron: «${await texto(barra.atender(4))}»`);
await foto(barra, "3-llamada-y-cuenta");
await boton(barra.atender(2), "Ya voy").tap();
await boton(barra.atender(4), "Ya voy").tap();
ver(await espera(barra.atender(4), "detached") && await espera(barra.cuentas.getByText("Mesa 4")) && (await boton(barra.cuentas, "Cobrar $356").count()) === 1, "con «Ya voy» la cuenta deja de sonar, pero no se pierde: espera en «Cuentas»");
await foto(barra, "4-espera-el-pago");
await boton(barra.cuentas, "Cobrar $356").tap(); await boton(barra.getByRole("dialog"), "Ya pagó $356").tap();
for (let i = 0; i < 50 && !(await pagosDe(4)).length; i++) await barra.waitForTimeout(60);
ver((await pagosDe(4))[0]?.monto === 356 && await espera(barra.cuentas.getByText("Ya pagaron")), "y la cobra: una sola persona hizo todo con un solo aparato");

console.log("2. Con el teléfono en la mano");
const mano = await abrir(MESERO, 390, 844, "/mesas"); await mano.getByText("Todo atendido.").waitFor();
ver(await mano.suena(async () => { orden = await pide(5, [TORRE, 1], [CERVEZA, 2]); await mano.atender(5).waitFor(); }), "suena igual que en la barra");
ver(!(await mano.suena(async () => { await boton(mano.atender(5), "Mandar a la barra").tap(); await mano.atender(5).filter({ hasText: "Prepárala en la barra" }).waitFor(); })), `al confirmarla no se le olvida que falta prepararla, y eso no suena: «${await texto(mano.atender(5))}»`);
ver((await mano.atender(5).locator('[style*="--columna"]').count()) === 2, "con sus dibujos, para reconocerla de un vistazo"); await mano.waitForTimeout(300); await foto(mano, "5-en-la-mano");
ver(await espera(barra.papel(5)), "en la tableta de la barra está colgada la misma");
await boton(mano.atender(5), "Ya la entregué").tap();
ver(await espera(mano.atender(5), "detached") && await espera(barra.papel(5), "detached"), "se entrega desde el teléfono y se descuelga de la barra");

console.log("3. Trae los dos aparatos");
await llama(5, "mesero"); await Promise.all([mano.atender(5).waitFor(), barra.atender(5).waitFor()]);
await boton(mano.atender(5), "Ya voy").tap();
ver(await espera(barra.atender(5), "detached"), "lo que atiende en uno se quita del otro: la barra no se queda sonando");
const vieja = await pide(6, [CERVEZA, 1]); await toca(MESERO, { tipo: "confirmar", id: vieja.id, confirmada: true });
await barra.papel(6).waitFor(); await toca(BARRA, parte(vieja.id, "barra", "preparando", "listo")); // así avisa una pantalla que se quedó abierta de antes
const recoger = (p) => p.atender(6).filter({ hasText: "Recógela en la barra" });
ver(await espera(recoger(barra)) && await espera(recoger(mano)) && await espera(barra.papel(6), "detached"), "una pantalla que se quedó abierta de antes no pierde nada: «Recógela en la barra» sale en las dos");
await boton(recoger(barra), "Ya la entregué").tap(); ver(await espera(mano.atender(6), "detached"), "y se entrega igual");

console.log("4. De una pantalla a la otra");
await barra.getByRole("banner").getByRole("link", { name: "Mesas" }).tap(); await barra.waitForURL("**/mesas");
ver(await espera(barra.placa(5)), "la tableta de la barra abre el plano de las mesas con un toque"); await foto(barra, "6-de-la-barra-a-mesas");
await barra.getByRole("banner").getByRole("link", { name: "Barra" }).tap(); await barra.waitForURL("**/barra"); ver(await espera(barra.getByRole("region", { name: "Por atender" })), "y regresa igual");
await barra.reload(); await barra.getByRole("region", { name: "Por atender" }).waitFor(); ver(barra.url().endsWith("/barra"), "al recargar se queda en la barra");
const enLaMano = await abrir(BARRA, 390, 844, "/barra"); await enLaMano.getByRole("navigation", { name: "Qué ver" }).waitFor();
await llama(3, "mesero"); await boton(enLaMano.getByRole("navigation", { name: "Qué ver" }), /Por atender 1/).waitFor();
ver(!(await enLaMano.atender(3).isVisible()), "si la barra se abre en un teléfono, se ve una cosa a la vez, y la pestaña dice cuánto hay en la otra");
await boton(enLaMano.getByRole("navigation", { name: "Qué ver" }), /Por atender/).tap(); ver(await espera(enLaMano.atender(3)), "que está a un toque");
ver((await enLaMano.getByRole("banner").getByRole("link", { name: "Mesas" }).count()) === 0, "ahí el salto a Mesas queda en el menú, donde sí cabe");

console.log("5. La cocina sigue viendo nada más lo suyo");
ver((await cocina.getByRole("region", { name: "Por atender" }).count()) === 0 && (await cocina.getByRole("banner").getByRole("link").count()) === 0, "sin llamadas, sin cuentas y sin otras pantallas");
const [a, c] = await Promise.all([toca(COCINA, { tipo: "confirmar", id: orden.id, confirmada: true }), toca(COCINA, parte(orden.id, "barra", "entregado", "listo"))]);
ver(a.status === 403 && c.status === 403, "y el servidor no la deja confirmar ni mover lo de la barra");

const raros = [cocina, barra, mano, enLaMano].flatMap((p) => p.errores);
ver(!raros.length, `sin errores en la consola ${raros.join(" | ").slice(0, 400)}`);
ver(!(await descuadres()).length, "y las cuentas cuadran");
await b.close(); await sql.end();
console.log(mal ? `\n${mal} por corregir` : "\nTodo bien"); process.exit(mal ? 1 : 0);
