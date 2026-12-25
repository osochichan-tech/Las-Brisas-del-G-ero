// La hoja del ensayo, paso por paso, con tres aparatos: quien atiende (teléfono), la cocina (tableta) y el teléfono de quien dirige,
// que saca los códigos con su cuenta y luego hace de cliente. node ensayo-hoja.mjs
import { mkdirSync } from "node:fs";
import { chromium, conectarTelefono, LAB, qr, sql } from "./aparatos.mjs";
import { limpia } from "./restaurante.mjs";
const FOTOS = "../vistas/ensayo-hoja"; mkdirSync(FOTOS, { recursive: true });
let mal = 0; const ver = (bien, que) => { if (!bien) mal++; console.log(`  ${bien ? "✓" : "✗"} ${que}`); };
const texto = async (l) => (await l.first().innerText()).replace(/\s+/g, " ").trim(); const espera = (l, state = "visible") => l.first().waitFor({ state, timeout: 5000 }).then(() => true, () => false);
const hasta = async (f, ms = 8000) => { const fin = Date.now() + ms; while (Date.now() < fin) { if (await f().catch(() => false)) return true; await new Promise((r) => setTimeout(r, 60)); } return false; };
const boton = (l, name) => l.getByRole("button", { name });
const b = await chromium.launch();
const contexto = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 700 }); c.setDefaultTimeout(6000); await c.addInitScript(() => { window.sonidos = 0; const o = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { window.sonidos++; return o.call(this); }; }); return c; };
const pagina = async (c) => { const p = await c.newPage(); p.errores = []; p.on("pageerror", (e) => p.errores.push(e.message)); p.foto = (n) => p.screenshot({ path: `${FOTOS}/${n}.png` }); p.suena = async (f) => { const a = await p.evaluate(() => sonidos); await f(); return hasta(async () => (await p.evaluate(() => sonidos)) > a, 3000); }; return p; };
await limpia(); await sql`truncate aparatos restart identity`;
const abreMenu = async (p, que) => { await boton(p, "Menú").tap(); await p.getByRole("navigation", { name: "Pantallas del restaurante" }).getByText(que, { exact: true }).tap(); };

console.log("Antes de empezar");
const mio = await contexto(390, 844); const cuenta = await pagina(mio);
const sacar = async (puesto, nombre) => { await cuenta.getByRole("radio", { name: new RegExp("^" + puesto) }).check({ force: true }); await cuenta.getByLabel("¿Cómo le dicen a ese aparato?").fill(nombre); await boton(cuenta, "Sacar el código").tap(); await cuenta.getByRole("img", { name: /Código QR para vincular/ }).waitFor(); await cuenta.waitForTimeout(250); return (await cuenta.locator("main").innerText()).match(/\b([2-9a-hjkmnp-z]{4}) ([2-9a-hjkmnp-z]{4})\b/).slice(1).join(""); };
const vincular = async (p, pase) => { await p.goto(`${LAB}/vincular#${pase}`); await boton(p, "Vincular").tap(); await p.waitForURL(/mesas|cocina|barra/); await p.locator("h1").first().waitFor(); };
// Su teléfono ya está vinculado como mesero de Plutarco, sin cuenta abierta
{ const duena = await contexto(390, 844); await duena.addInitScript(() => localStorage.setItem("brisas-sucursal", "plutarco")); const p = await pagina(duena); await p.goto(`${LAB}/__entrar`); await p.goto(`${LAB}/aparatos`); await p.getByText("Todavía ninguno").waitFor(); await p.getByLabel("¿Cómo le dicen a ese aparato?").fill("El mío"); await boton(p, "Sacar el código").tap(); await p.getByRole("img", { name: /Código QR para vincular/ }).waitFor(); await vincular(cuenta, (await p.locator("main").innerText()).match(/\b([2-9a-hjkmnp-z]{4}) ([2-9a-hjkmnp-z]{4})\b/).slice(1).join("")); await duena.close(); }
await cuenta.goto(`${LAB}/aparatos`); await cuenta.waitForTimeout(700); console.log("  vinculado y sin cuenta, /aparatos lo lleva a:", new URL(cuenta.url()).pathname);
await cuenta.goto(`${LAB}/login`); await cuenta.waitForTimeout(700); ver(new URL(cuenta.url()).pathname === "/login" && /cuenta de Google/.test(await texto(cuenta.locator("main, body"))), "en /login sí le deja entrar con su cuenta");
await cuenta.goto(`${LAB}/__entrar`); await cuenta.goto(`${LAB}/login`); await cuenta.waitForURL("**/admin"); ver(true, "ya con la cuenta, /login lleva al panel"); await abreMenu(cuenta, "Aparatos"); await cuenta.waitForURL("**/aparatos");
if (await espera(cuenta.getByText("¿En qué sucursal está este aparato?"))) { console.log("  la primera vez pregunta la sucursal"); await boton(cuenta, /Cubitos/).tap(); }
await boton(cuenta, "Sacar el código").waitFor(); ver(/Aparatos de Cubitos/.test(await texto(cuenta.locator("h1"))), `arriba dice la sucursal: «${await texto(cuenta.locator("h1"))}»`);
const [cAtiende, cCocina] = [await contexto(393, 852), await contexto(1180, 820)]; const atiende = await pagina(cAtiende), cocina = await pagina(cCocina);
await vincular(atiende, await sacar("Mesero", "Teléfono de quien atiende")); ver(/Mesas de Cubitos/.test(await texto(atiende.locator("h1"))), `con el código de Mesero queda en «${await texto(atiende.locator("h1"))}»`);
await boton(cuenta, "Sacar el código").waitFor(); await vincular(cocina, await sacar("Cocina", "Tableta de la cocina")); ver(/Cocina de Cubitos/.test(await texto(cocina.locator("h1"))), `con el de Cocina, en «${await texto(cocina.locator("h1"))}»`);
await atiende.locator("h1").tap(); await cocina.locator("h1").tap();

console.log("1. Cliente: dos platillos de la cocina y un cóctel");
await conectarTelefono(mio); const tel = await pagina(mio);
await tel.goto(await qr(1)); await tel.waitForSelector("[data-carta][data-origen]");
const agregar = async (n) => { await tel.locator(".renglon").filter({ has: tel.getByText(n, { exact: true }) }).locator("[data-agregar-platillo]").first().tap(); await tel.waitForTimeout(150); };
await agregar("Empanada de camarón"); await agregar("Tierra y mar"); await agregar("Torre de mariscos");
const ventana = tel.locator("[data-dialogo-pedido]"); await tel.locator("[data-barra-pedido]").tap(); await tel.waitForTimeout(450);
ver(await atiende.suena(() => boton(ventana, "Enviar a mi mesero").tap()), "suena el aparato de quien atiende"); await atiende.locator("li[data-tipo]").first().waitFor(); console.log("  le sale:", await texto(atiende.locator("li[data-tipo]")));

console.log("2. Quien atiende: ya no quieren un platillo; quítalo y mándalo");
await boton(atiende, "Corregir").tap(); await atiende.waitForTimeout(300); await atiende.foto("2-corregir"); await atiende.locator("li[data-tipo] li", { hasText: "Tierra y mar" }).getByRole("button", { name: "Uno menos" }).tap(); console.log("  botones al corregir:", (await atiende.locator("li[data-tipo] button").allInnerTexts()).join(" | ")); await boton(atiende, "Guardar").tap();
await boton(atiende, "Mandar a cocina y barra").waitFor(); ver(await cocina.suena(() => boton(atiende, "Mandar a cocina y barra").tap()), "suena en la cocina"); await boton(cocina, "Ya está").waitFor(); const enCocina = await texto(cocina.locator("section[data-estacion]")); ver(/Empanada/.test(enCocina) && !/Tierra y mar|Torre/.test(enCocina), "a la cocina le llega solo lo suyo, sin lo que quitaron"); await atiende.getByText("Prepárala en la barra").waitFor(); await atiende.waitForTimeout(300); await atiende.foto("2-atiende");

console.log("3. Cocina: cuando esté, avisa");
ver(await atiende.suena(() => boton(cocina, "Ya está").tap()), "le suena a quien atiende"); ver(await espera(atiende.getByText("Recógela en la cocina")), "y dice «Recógela en la cocina»"); await atiende.waitForTimeout(300); await atiende.foto("3-atiende");

console.log("4. Quien atiende: llévale todo, también lo de la barra");
let veces = 0; while (await boton(atiende, "Ya la entregué").count() && veces < 5) { const antes = await boton(atiende, "Ya la entregué").count(); await boton(atiende, "Ya la entregué").first().tap(); veces++; await hasta(async () => (await boton(atiende, "Ya la entregué").count()) < antes); await atiende.waitForTimeout(250); }
const sello = ventana.locator("[data-sello]"); ver(await hasta(async () => (await texto(sello)) === "Servido", 12000), `con ${veces} toques en «Ya la entregué», el teléfono del cliente dice «${await texto(sello)}»`);

console.log("5. Cliente: faltan servilletas, pide que vengan");
await boton(ventana, "Cerrar").tap(); await tel.waitForTimeout(400); const llamar = async (que) => { await tel.locator("[data-abrir-llamada]").tap(); await tel.waitForTimeout(400); await boton(tel.locator("[data-dialogo-llamada]"), que).tap(); };
ver(await atiende.suena(() => llamar("Que venga mi mesero")), "suena"); ver(await espera(atiende.getByText("Mesa 1 te llama")), "y dice «Mesa 1 te llama»"); await boton(atiende, "Ya voy").tap(); await atiende.locator("li[data-tipo]").first().waitFor({ state: "detached" });

console.log("6. Cliente: pide la cuenta, paga en efectivo con un billete");
await tel.waitForTimeout(500); await llamar("La cuenta, por favor"); const hoja = tel.locator("[data-dialogo-cuenta]"); await boton(hoja, /En efectivo/).waitFor(); await tel.waitForTimeout(300); await boton(hoja, /En efectivo/).tap(); await hoja.getByText("$500", { exact: true }).tap(); ver(await atiende.suena(() => boton(hoja, "Pedir la cuenta").tap()), "suena"); await espera(atiende.getByText("Mesa 1 pide la cuenta")); ver(/cambio/.test(await texto(atiende.locator("li[data-tipo]"))), `le sale: ${await texto(atiende.locator("li[data-tipo]"))}`);

console.log("7. Quien atiende: cóbrale");
await boton(atiende, "Cobrar").tap(); await atiende.waitForTimeout(500); await boton(atiende.getByRole("dialog"), /^Ya pagó/).tap(); await atiende.waitForTimeout(500); await boton(atiende, /^Mesas$/).tap(); const placa = atiende.locator("button[data-aviso]").filter({ hasText: /^(Mesa )?1(?!\d)/ }); ver(await hasta(async () => /Libre/i.test(await texto(placa))), `la mesa queda: ${await texto(placa)}`);

console.log("Antes de irte: borrar la prueba");
await cuenta.goto(`${LAB}/login`); await cuenta.waitForURL("**/admin"); await boton(cuenta, "Caja").tap(); const cubitos = cuenta.locator("article,section,div").filter({ has: cuenta.getByRole("heading", { name: "Cubitos" }) }).last(); await cuenta.getByText("Ver el pago").tap(); await cuenta.waitForTimeout(300); console.log("  Caja antes:", await texto(cuenta.locator("main p").first())); await cuenta.foto("8-caja"); await boton(cuenta, /^Quitar el pago/).tap(); await cuenta.waitForTimeout(700); console.log("  dice:", await texto(cuenta.getByRole("status").last())); await cuenta.foto("8-quitado"); ver(/\$0 por las mesas/.test(await texto(cuenta.locator("main p").first())), `Caja después: ${await texto(cuenta.locator("main p").first())}`);
await abreMenu(cuenta, "Mesas"); await cuenta.waitForURL("**/mesas"); await boton(cuenta, /^Mesas$/).tap(); const suya = cuenta.locator("button[data-aviso]").filter({ hasText: /^(Mesa )?1(?!\d)/ }); console.log("  la mesa vuelve a deber:", await texto(suya)); await suya.tap(); await cuenta.waitForTimeout(500); const dlg = cuenta.getByRole("dialog"); await boton(dlg, "Corregir").tap(); await cuenta.waitForTimeout(250); await cuenta.foto("8-cancelar"); await boton(dlg, "Cancelar la comanda").tap(); await cuenta.waitForTimeout(500); const abierta = await dlg.count(); if (abierta) { console.log("  la hoja sigue abierta y dice:", (await texto(dlg)).slice(0, 120)); await cuenta.foto("8-cancelada"); await cuenta.keyboard.press("Escape"); await dlg.waitFor({ state: "detached" }); } console.log("  dice:", await texto(cuenta.getByRole("status").last())); ver(await hasta(async () => /Libre/i.test(await texto(suya))), `y al cancelar la comanda queda: ${await texto(suya)}`);
const [fila] = await sql`select o.status, o.paid_at, p.quitado_at is not null as quitado from orders o join pagos p on p.mesa_id = o.mesa_id order by o.id desc limit 1`; console.log("  en la base:", JSON.stringify(fila));

console.log("Antes de irte: quitar los aparatos que no se quedan");
await abreMenu(cuenta, "Aparatos"); await boton(cuenta, "Quitar Tableta de la cocina").tap(); await boton(cuenta, "Quitarlo").tap(); ver(await cocina.waitForURL(/login|vincular/, { timeout: 8000 }).then(() => true, () => false), `la tableta se sale sola: ${new URL(cocina.url()).pathname}`);
ver(![atiende, cocina, cuenta, tel].some((p) => p.errores.length), "sin errores"); await limpia(); await sql.end(); await b.close(); console.log(mal ? `\n${mal} mal` : "\nTodo bien"); process.exit(mal ? 1 : 0);
