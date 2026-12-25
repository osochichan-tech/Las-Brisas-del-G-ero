// De punta a punta: el teléfono pide, el mesero confirma, la cocina y la barra preparan lo suyo, se entrega y se cobra.
// Lo de la cocina hay que ir por ello; lo de la barra lo lleva quien lo prepara (ver una-persona.mjs).
import { aparato, chromium, conectarTelefono, LAB, qr, sql } from "./aparatos.mjs";
let fallas = 0; const revisar = (si, que) => { console.log(`${si ? "✓" : "✗"} ${que}`); if (!si) fallas++; };
const b = await chromium.launch(); const red = (q) => fetch(`${LAB}/__red?${q}`); await red("corte=no");
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); ctx.setDefaultTimeout(6000); await conectarTelefono(ctx);
const tel = await ctx.newPage(); tel.errores = []; tel.on("pageerror", (e) => tel.errores.push(e.message));
const [mesero, mesero2, cocina, barra] = await Promise.all([aparato(b, 820, 1180, "/mesas"), aparato(b, 393, 852, "/mesas"), aparato(b, 1180, 820, "/cocina"), aparato(b, 1180, 820, "/barra")]);
for (const p of [mesero, mesero2, cocina, barra]) p.context().setDefaultTimeout(6000);
const pendiente = (p, mesa) => p.locator("li[data-tipo]").filter({ hasText: new RegExp(`Mesa ${mesa}(?!\\d)`) });
const papel = (mesa, p = cocina) => p.locator("section[data-estacion] li").filter({ hasText: new RegExp(`Mesa ${mesa}(?!\\d)`) }).filter({ has: p.getByRole("button") });
const placa = (p, mesa) => p.locator("button[data-aviso]").filter({ hasText: new RegExp(`^(Mesa )?${mesa}(?!\\d)`) }).first();
const texto = async (l) => (await l.innerText()).replace(/\s+/g, " ").trim();
const espera = (l, estado = "visible") => l.first().waitFor({ state: estado, timeout: 4000 }).then(() => true, () => false);
const boton = (l, name) => l.getByRole("button", { name });
await mesero.locator("li[data-tipo]").first().waitFor(); await mesero.locator("h1").tap(); await cocina.locator("h1").tap(); await barra.locator("h1").tap(); await mesero.waitForTimeout(400);

console.log("1. El teléfono pide desde la mesa 6");
await tel.goto(await qr(6)); await tel.waitForSelector("[data-carta][data-origen]");
revisar((await tel.getAttribute("[data-carta]", "data-origen")) !== "respaldo", `la carta viene de Supabase (${await tel.getAttribute("[data-carta]", "data-origen")})`);
const agregar = (nombre) => tel.locator(".renglon").filter({ has: tel.getByText(nombre, { exact: true }) }).locator("[data-agregar-platillo]").first().tap();
await agregar("Torre de mariscos"); await agregar("Empanada de camarón"); await agregar("Empanada de camarón");
const ventana = tel.locator("[data-dialogo-pedido]"); const abrirPedido = async () => { await tel.locator("[data-barra-pedido]").tap(); await tel.waitForTimeout(500); }; const cerrar = async () => { await boton(ventana, "Cerrar").tap(); await tel.waitForTimeout(400); };
await abrirPedido(); await ventana.locator("[data-nota]").first().fill("Sin pepino"); const antes = await mesero.evaluate(() => sonidos);
const t0 = Date.now(); await boton(ventana, "Enviar a mi mesero").tap();
const llego = await espera(pendiente(mesero, 6)); const tardo = Date.now() - t0;
revisar(llego, `le llega al mesero sin recargar (${tardo} ms)`);
const dice = await texto(pendiente(mesero, 6)); revisar(/Torre de mariscos/.test(dice) && /Sin pepino/.test(dice) && /2 .*Empanada de camarón/.test(dice) && /\$356/.test(dice), `con platillos, nota y total: «${dice}»`);
revisar(await espera(pendiente(mesero2, 6)), "también en el otro aparato"); await mesero.waitForTimeout(300);
revisar((await mesero.evaluate(() => sonidos)) > antes, "suena el timbre"); revisar((await papel(6).count()) + (await papel(6, barra).count()) === 0, "ni la cocina ni la barra la ven todavía: falta que el mesero confirme");
const sello = ventana.locator(".comanda [data-sello]").first(); await sello.waitFor(); revisar(/confirmar/i.test(await texto(sello)), `el teléfono dice «${await texto(sello)}»`);

console.log("2. El mesero corrige y la manda: la Torre a la barra y las empanadas a la cocina");
await boton(pendiente(mesero, 6), "Corregir").tap(); await boton(pendiente(mesero, 6), /Uno más/).nth(1).tap(); await boton(pendiente(mesero, 6), "Guardar").tap(); await mesero.waitForTimeout(400);
revisar(/\$404/.test(await texto(pendiente(mesero, 6))), "con otra empanada el total sube a $404");
const sono = await Promise.all([cocina, barra].map((p) => p.evaluate(() => sonidos))); const t1 = Date.now(); await boton(pendiente(mesero, 6), "Mandar a cocina y barra").tap();
revisar(await espera(papel(6)) && await espera(papel(6, barra)), `se cuelga en las dos (${Date.now() - t1} ms)`); await cocina.waitForTimeout(300); const suena = await Promise.all([cocina, barra].map((p) => p.evaluate(() => sonidos))); revisar(suena[0] > sono[0], "suena en la cocina"); revisar(suena[1] === sono[1], "en la barra no: ahí ya había sonado cuando la pidieron");
const enCocina = await texto(papel(6)), enBarra = await texto(papel(6, barra)); const folioDe = (t) => t.match(/N\.º (\d+)/)?.[1];
revisar(/3 .*Empanada/.test(enCocina) && !/Torre/.test(enCocina), `la cocina solo ve lo suyo: «${enCocina}»`); revisar(/Torre de mariscos/.test(enBarra) && /Sin pepino/.test(enBarra) && !/Empanada/.test(enBarra), `la barra también: «${enBarra}»`); revisar(folioDe(enCocina) && folioDe(enCocina) === folioDe(enBarra), `con el mismo folio (${folioDe(enCocina)})`);
revisar(await espera(pendiente(mesero, 6).filter({ hasText: "Prepárala en la barra" })) && await espera(pendiente(mesero2, 6).filter({ hasText: "Prepárala en la barra" })) && (await pendiente(mesero, 6).count()) === 1, "en los dos aparatos del mesero queda lo que falta preparar en la barra"); revisar(/en cocina y barra/i.test(await texto(placa(mesero, 6))), `la mesa dice: «${await texto(placa(mesero, 6))}»`);
await cerrar(); await abrirPedido(); await tel.waitForFunction(() => /preparación/.test(document.querySelector(".comanda [data-sello]").textContent)).catch(() => {});
const comanda = await texto(ventana.locator(".comanda").first()); revisar(/preparación/.test(await texto(sello)) && /\$404/.test(comanda), `el teléfono ve la corrección y «${await texto(sello)}»`);

console.log("3. Cada quien termina a su tiempo y se entrega por partes");
await boton(papel(6, barra), "Ya la entregué").tap(); revisar(await espera(papel(6, barra), "detached") && await espera(pendiente(mesero, 6), "detached") && (await papel(6).count()) === 1, "la barra terminó primero y la llevó: se descuelga, sale de la fila del mesero y sigue en la cocina");
await boton(barra.locator("body"), "Deshacer").tap(); revisar(await espera(papel(6, barra)) && await espera(pendiente(mesero, 6)), "si se equivocaron, «Deshacer» la cuelga otra vez"); await boton(papel(6, barra), "Ya la entregué").tap(); await espera(pendiente(mesero, 6), "detached");
await mesero.waitForTimeout(300); revisar(/en cocina/i.test(await texto(placa(mesero, 6))) && !/barra/i.test(await texto(placa(mesero, 6))) && (await placa(mesero, 6).locator('img[src*="torre"], svg, [data-lugar]').count()) > 0, `la Torre ya está en la mesa y falta lo demás: «${await texto(placa(mesero, 6))}»`);
await boton(papel(6), "Ya está").tap(); revisar(await espera(pendiente(mesero, 6)) && /Recógela en la cocina/.test(await texto(pendiente(mesero, 6))) && !/Torre/.test(await texto(pendiente(mesero, 6))), `luego la cocina: «${await texto(pendiente(mesero, 6))}»`);
await boton(pendiente(mesero, 6), "Ya la entregué").tap(); await espera(pendiente(mesero, 6), "detached"); await mesero.waitForTimeout(300); revisar(/servida/i.test(await texto(placa(mesero, 6))) && /\$404/.test(await texto(placa(mesero, 6))), `con todo entregado queda: «${await texto(placa(mesero, 6))}»`);

console.log("4. La cuenta");
await cerrar(); await tel.locator("[data-abrir-llamada]").tap(); await tel.waitForTimeout(400); await tel.locator("[data-dialogo-llamada]").getByRole("button", { name: "La cuenta, por favor" }).tap();
const cuenta = tel.locator("[data-dialogo-cuenta]"); revisar(await espera(cuenta.getByText("$404", { exact: true })), "el teléfono dice cuánto es"); await boton(cuenta, /En efectivo/).tap(); await cuenta.getByText("$500", { exact: true }).tap(); await boton(cuenta, "Pedir la cuenta").tap();
revisar(await espera(pendiente(mesero, 6)) && /pide la cuenta.*\$404.*Paga con \$500, son \$96 de cambio/.test(await texto(pendiente(mesero, 6))), `le llega: «${await texto(pendiente(mesero, 6))}»`);
await boton(pendiente(mesero, 6), "Cobrar").tap(); await mesero.waitForTimeout(600); const hoja = mesero.getByRole("dialog"); revisar(/Por cobrar \$404.*Cambio \$96/.test(await texto(hoja)), "al cobrar ya viene cuánto cambio darle");
await boton(hoja, "Ya pagó $404").tap(); await mesero.waitForTimeout(700); revisar(/libre/i.test(await texto(placa(mesero, 6))) && await espera(pendiente(mesero, 6), "detached"), "al cobrar, la mesa queda libre y la llamada se quita");
await boton(mesero.locator("body"), "Deshacer").tap(); await mesero.waitForTimeout(500); revisar(/\$404/.test(await texto(placa(mesero, 6))), `«Deshacer» regresa la cuenta («${await texto(placa(mesero, 6))}»)`);
await placa(mesero, 6).tap(); await mesero.waitForTimeout(600); revisar(/Entregada/.test(await texto(hoja)), "desde el plano, la hoja de la mesa trae la comanda entregada"); await boton(hoja, "Cobrar $404").tap(); await boton(hoja, "Ya pagó $404").tap(); await mesero.waitForTimeout(500);
const [fila] = await sql`select o.status, o.total, o.paid_at = p.cerrado_at as pagada, p.metodo, p.monto, p.cobrado_por from orders o join pagos p on p.mesa_id = o.mesa_id and p.quitado_at is null order by o.id desc, p.created_at desc limit 1`; revisar(fila.status === "entregado" && fila.pagada && fila.total === 404 && fila.monto === 404 && fila.cobrado_por === "Dueño", `en la base: ${JSON.stringify(fila)}`);

console.log("5. Cuando el internet falla");
await mesero.context().setOffline(true); await boton(pendiente(mesero, 4), "Mandar a cocina y barra").tap(); await mesero.waitForTimeout(500);
revisar((await boton(pendiente(mesero, 4), /^Mandar/).count()) === 0 && (await pendiente(mesero, 4).filter({ hasText: "Prepárala en la barra" }).count()) === 1, "sin internet, el toque se ve de inmediato en la tableta"); revisar((await papel(4).count()) === 0, "pero la cocina todavía no lo recibe"); await espera(mesero.getByText(/Sin conexión/));
revisar(/Sin conexión/.test(await texto(mesero.locator("header [role=status]"))), `y se avisa: «${await texto(mesero.locator("header [role=status]"))}»`);
await mesero.context().setOffline(false); revisar(await espera(papel(4)) && await espera(papel(4, barra)), "al volver el internet se manda solo");
await red("falla=3"); await boton(pendiente(mesero, 7), "Ya la entregué").tap(); const aviso = mesero.getByText("No se guardó. Revisa el internet."); const fallo = await aviso.waitFor({ timeout: 9000 }).then(() => true, () => false);
revisar(fallo && await espera(pendiente(mesero, 7)), "si el servidor falla 3 veces, la comanda regresa a la fila y lo dice"); await boton(mesero.locator("body"), "Reintentar").tap(); revisar(await espera(pendiente(mesero2, 7), "detached"), "«Reintentar» la entrega, y también se quita en el otro aparato");
await red("corte=si"); await tel.goto(await qr(6)); await tel.waitForSelector("[data-carta][data-origen]"); await agregar("Tierra y mar"); await abrirPedido(); await boton(ventana, "Enviar a mi mesero").tap(); await ventana.locator(".comanda").first().waitFor(); await mesero.waitForTimeout(700);
revisar((await pendiente(mesero, 6).count()) === 0, "con la conexión en vivo cortada no llega…"); await red("corte=no"); revisar(await espera(pendiente(mesero, 6)), "…y al reconectarse se pone al día sola");

console.log("6. Dos meseros tocan lo mismo a la vez");
// Con click() dentro de la página y no con tap(): tap espera a que nada se mueva, y para entonces el otro ya ganó
const aLaVez = [mesero, mesero2].map((p) => boton(pendiente(p, 6), "Mandar a la cocina")); await Promise.all(aLaVez.map((l) => l.waitFor()));
await red("demora=250"); await Promise.all(aLaVez.map((l) => l.evaluate((x) => x.click()))); await mesero.waitForTimeout(1200); await red("corte=no");
const colgadas = await papel(6).count(); revisar(colgadas === 1, `se cuelga una sola vez (${colgadas})`);
const avisos = (await Promise.all([mesero, mesero2].map((p) => p.locator("[role=status]").allInnerTexts()))).flat().filter(Boolean).map((x) => x.replace(/\s+/g, " ")); revisar(!avisos.some((x) => /No se guardó/.test(x)), `y a nadie le sale error (${avisos.join(" | ")})`);
await Promise.all([boton(papel(4), "Ya está").tap(), boton(papel(4, barra), "Ya la entregué").tap()]); await mesero.waitForTimeout(900); const suya = pendiente(mesero, 4);
const [{ partes }] = await sql`select o.partes from orders o join mesas m on m.id = o.mesa_id where m.numero = 4 and m.sucursal = 'cubitos' order by o.id desc limit 1`; const como = Object.fromEntries(partes.map((p) => [p.estacion, p.estado]));
revisar(como.cocina === "listo" && como.barra === "entregado" && (await suya.count()) === 1 && /Recógela en la cocina/.test(await texto(suya)) && (await papel(4).count()) + (await papel(4, barra).count()) === 0, `si la cocina termina justo cuando la barra entrega, no se pierde ninguna (${JSON.stringify(como)})`); revisar(/listo en cocina/i.test(await texto(placa(mesero, 4))), `y la mesa dice: «${await texto(placa(mesero, 4))}»`);
const raros = [tel, mesero, mesero2, cocina, barra].flatMap((p) => p.errores).filter((e) => !/status of 50[03]|ERR_INTERNET_DISCONNECTED/.test(e)); // esos los provocó esta prueba
revisar(raros.length === 0, `sin errores en consola (${raros.join(" | ").slice(0, 500) || "ninguno"})`);
await b.close(); await sql.end(); console.log(fallas ? `\n${fallas} por corregir` : "\nTodo bien"); process.exit(fallas ? 1 : 0);
