// Vincular tabletas y teléfonos: el dueño saca el código, el aparato lo escanea y solo puede lo suyo. node vincular.mjs [carpeta de capturas]
import { chromium, LAB, qr as cartaDe, sql, codigoDe } from "./aparatos.mjs"; import jsQR from "jsqr"; import { PNG } from "pngjs"; import superjson from "superjson"; import { mkdirSync } from "node:fs";
const V = process.argv[2] ?? "../vistas/vincular"; mkdirSync(V, { recursive: true });
let mal = 0; const ver = (bien, que) => { if (!bien) mal++; console.log(`${bien ? "✓" : "✗"} ${que}`); };
const listo = async (que, f, ms = 4000) => { const fin = Date.now() + ms; let x; while (Date.now() < fin) { try { if (await f()) return ver(true, que); } catch (e) { x = e; } await new Promise((r) => setTimeout(r, 40)); } ver(false, que + (x ? ` (${x.message.split("\n")[0]})` : "")); };
await sql`truncate aparatos restart identity`;
const b = await chromium.launch(); const errores = [];
const abrir = async (w, h, dueno) => { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: 2 }); c.setDefaultTimeout(5000); const p = await c.newPage(); p.on("pageerror", (e) => errores.push(e.message)); if (dueno) { await c.addInitScript(() => localStorage.setItem("brisas-sucursal", "cubitos")); await p.goto(`${LAB}/__entrar`); } return p; };
const foto = (p, n) => p.screenshot({ path: `${V}/${n}.png` });
const api = async (p, metodo, ruta, cuerpo) => { const r = await p.request.fetch(`${LAB}/_api/${ruta}`, { method: metodo, ...(cuerpo !== undefined && { data: typeof cuerpo === "string" ? cuerpo : superjson.stringify(cuerpo), headers: { "content-type": "application/json" } }) }); return { status: r.status(), datos: superjson.parse(await r.text()) }; };
const toca = (p, sucursal, accion) => api(p, "POST", "admin/tablero", { sucursal, accion });
const aviso = (p) => p.getByRole("status").last();

console.log("1. El dueño saca el código");
const dueno = await abrir(390, 844, true); await dueno.goto(`${LAB}/aparatos`); await dueno.getByText("Todavía ninguno").waitFor(); await foto(dueno, "1-vacia");
const sacar = async (puesto, nombre) => { await dueno.getByRole("radio", { name: new RegExp("^" + puesto) }).check({ force: true }); await dueno.getByLabel("¿Cómo le dicen a ese aparato?").fill(nombre); await dueno.getByRole("button", { name: "Sacar el código" }).tap(); await dueno.getByRole("img", { name: /Código QR para vincular/ }).waitFor(); await dueno.waitForTimeout(400); return (await dueno.locator("article p").filter({ hasText: /^[a-z0-9]{4} [a-z0-9]{4}$/ }).innerText()).trim(); };
await dueno.getByRole("button", { name: "Sacar el código" }).tap(); ver(await dueno.getByLabel("¿Cómo le dicen a ese aparato?").evaluate((e) => e.validity.valueMissing), "sin nombre no lo saca");
const letras = await sacar("Cocina", "Tableta de la cocina"); await foto(dueno, "2-boleto"); ver(/^[2-9a-hjkmnp-z]{4} [2-9a-hjkmnp-z]{4}$/.test(letras), `salen ocho letras fáciles de leer: «${letras}»`);
const imagen = PNG.sync.read(await dueno.getByRole("img", { name: /Código QR para vincular/ }).screenshot()); const leido = jsQR(new Uint8ClampedArray(imagen.data), imagen.width, imagen.height)?.data;
ver(leido === `${LAB}/vincular#${letras.replace(" ", "")}`, `el QR lleva a la página de vincular: ${leido}`);
ver(await dueno.evaluate(() => document.activeElement?.tagName === "H3"), "el lector de pantalla se entera: el foco pasa al boleto");

console.log("2. La tableta de la cocina lo escanea");
const tableta = await abrir(1180, 820); await tableta.goto(leido); await tableta.waitForTimeout(700); await foto(tableta, "3-vincular"); ver((await tableta.getByLabel("Escribe el código").inputValue()) === letras, "el código ya viene escrito");
await tableta.getByRole("button", { name: "Vincular" }).tap(); await tableta.waitForURL("**/cocina"); await tableta.locator("ul li").first().waitFor(); await tableta.waitForTimeout(500); await foto(tableta, "4-cocina");
ver(/Cocina de Cubitos/.test((await tableta.locator("h1").innerText()).replace(/\s+/g, " ")), "cae en la cocina de su sucursal, sin preguntar nada"); ver((await tableta.getByRole("button", { name: /Menú|Salir/ }).count()) === 0, "no tiene menú ni salida: nadie se sale por accidente");
await listo("al dueño se le quita el boleto y le avisa", async () => /Tableta de la cocina: ya quedó vinculado/.test(await aviso(dueno).innerText()) && (await dueno.getByRole("img", { name: /Código QR/ }).count()) === 0); await listo("y sale en su lista", async () => (await dueno.locator("article li", { hasText: "Tableta de la cocina" }).count()) === 1); await dueno.waitForTimeout(400); await dueno.locator("#vinculados").scrollIntoViewIfNeeded(); await foto(dueno, "5-lista");
const galleta = (await tableta.context().cookies()).find((c) => c.name === "brisas_aparato"); const dias = (galleta.expires - Date.now() / 1000) / 86400;
ver(galleta.httpOnly && galleta.secure && galleta.sameSite === "Lax" && dias > 399 && dias <= 400, `la llave: HttpOnly, Secure, SameSite=${galleta.sameSite}, ${Math.round(dias)} días`);
const [fila] = await sql`select * from aparatos`; ver(fila.pase_hash === null && /^[0-9a-f]{64}$/.test(fila.llave_hash) && !JSON.stringify(fila).includes(galleta.value) && !JSON.stringify(fila).includes(letras.replace(" ", "")), "en la base no queda ni el código ni la llave, solo la huella");

console.log("3. Un código sirve una vez");
const otro = await abrir(390, 844); const intentar = async (codigo) => { await otro.goto(`${LAB}/vincular`); await otro.getByLabel("Escribe el código").fill(codigo); await otro.getByRole("button", { name: "Vincular" }).tap(); await otro.waitForTimeout(500); return otro.getByRole("alert").innerText(); };
ver(/ya se usó, ya venció/.test(await intentar(letras)), "el mismo código en otro aparato ya no entra"); await foto(otro, "6-usado"); ver(/no sirve/.test(await intentar("aaaa aaaa")), "uno inventado tampoco");
const vencido = await sacar("Barra", "Tableta de la barra"); await sql`update aparatos set pase_vence = now() - interval '1 second' where pase_hash is not null`; ver(/no sirve/.test(await intentar(vencido)) && otro.url().endsWith("/vincular"), "ni uno vencido"); await dueno.getByRole("button", { name: "Cerrar" }).tap();
await otro.context().setOffline(true); await otro.getByRole("button", { name: "Vincular" }).tap(); await listo("sin internet lo dice", async () => (await otro.getByRole("alert").innerText()) === "No se pudo vincular. Revisa el internet."); await otro.context().setOffline(false);

console.log("4. El teléfono de un mesero, tecleado en mayúsculas");
const paraJuan = await sacar("Mesero", "Teléfono de Juan"); await otro.goto(`${LAB}/vincular`); await otro.getByLabel("Escribe el código").fill(paraJuan.toUpperCase().replace(" ", "-")); await otro.getByRole("button", { name: "Vincular" }).tap(); await otro.waitForURL("**/mesas"); const juan = otro; await juan.locator("li[data-tipo]").first().waitFor();
ver((await sql`select count(*)::int as n from aparatos`)[0].n === 2, "el código vencido se borró solo al sacar otro");
await juan.getByRole("button", { name: "Menú" }).tap(); await juan.waitForTimeout(300); await foto(juan, "7-menu-mesero"); const menu = (await juan.getByRole("navigation", { name: "Pantallas del restaurante" }).innerText()).split("\n").filter(Boolean); ver(menu.join() === "Mesas,Cocina,Barra", `su menú: ${menu.join(", ")}`); await juan.keyboard.press("Escape");

console.log("5. Trabajan en vivo");
const cuatro = juan.locator("li[data-tipo]").filter({ hasText: /Mesa 4(?!\d)/ }); const papel = tableta.locator("ul > li").filter({ hasText: /Mesa 4(?!\d)/ });
await cuatro.getByRole("button", { name: "Mandar a cocina y barra" }).tap(); const t0 = Date.now(); await papel.waitFor(); ver(true, `lo que confirma el mesero se cuelga en la cocina (${Date.now() - t0} ms)`);
await papel.getByRole("button", { name: "Ya está" }).tap(); await listo("y al terminar, el mesero ve que la recoja", async () => /Recógela en la cocina/.test(await cuatro.innerText())); await tableta.getByRole("button", { name: "Deshacer" }).tap(); await listo("la cocina puede deshacerlo", async () => (await papel.count()) === 1);

console.log("6. Cada quien, nada más lo suyo");
for (const ruta of ["/mesas", "/barra", "/mesas/qr", "/aparatos", "/admin"]) { await tableta.goto(LAB + ruta); await tableta.waitForURL("**/cocina").catch(() => {}); if (!tableta.url().endsWith("/cocina")) ver(false, `la cocina entró a ${ruta}`); } ver(tableta.url().endsWith("/cocina"), "la cocina no puede abrir las otras pantallas");
for (const ruta of ["/mesas/qr", "/aparatos", "/admin"]) { await juan.goto(LAB + ruta); await juan.waitForURL("**/mesas").catch(() => {}); if (!juan.url().endsWith("/mesas")) ver(false, `el mesero entró a ${ruta}`); } await juan.goto(`${LAB}/cocina`); await juan.locator("ul li").first().waitFor(); ver(juan.url().endsWith("/cocina"), "el mesero sí puede ver la cocina, pero no lo del dueño");
const { datos: tablero } = await api(tableta, "GET", "admin/tablero?sucursal=cubitos"); const id = tablero.comandas.find((c) => c.mesa === 4).id;
const parte = (estacion, estado, de) => ({ tipo: "parte", id, estacion, estado, de });
const quiere = async (que, promesa, status) => { const r = await promesa; if (r.status !== status) ver(false, `${que}: contestó ${r.status}, se esperaba ${status}`); return r.status === status; };
const si = async (que, lista) => ver((await Promise.all(lista)).every(Boolean), que);
await si("por la API, la cocina no confirma, cancela, corrige, atiende, entrega ni cobra", [["confirmar", { tipo: "confirmar", id, confirmada: false }], ["cancelar", { tipo: "cancelar", id, cancelada: true }], ["corregir", { tipo: "corregir", id, cantidades: [1, 1, 1] }], ["atender", { tipo: "atender", id: 1 }], ["cobrar", { tipo: "pagar", id: crypto.randomUUID(), mesa: 4, metodo: "efectivo", monto: 10 }], ["quitar un pago", { tipo: "quitarPago", id: crypto.randomUUID() }], ["mandar la cuenta", { tipo: "pedirCuenta", mesa: 4, pedida: true }], ["entregar", parte("cocina", "entregado", "listo")], ["lo de la barra", parte("barra", "listo", "preparando")]].map(([q, a]) => quiere(q, toca(tableta, "cubitos", a), 403)));
const [comanda] = await sql`select status, paid_at, partes from orders where id = ${id}`; ver(comanda.status === "preparando" && !comanda.paid_at && comanda.partes.every((p) => p.estado === "preparando"), "y la comanda sigue igual en la base");
await si("ni ve ni toca la otra sucursal", [quiere("leer Plutarco", api(tableta, "GET", "admin/tablero?sucursal=plutarco"), 403), quiere("tocar Plutarco", toca(tableta, "plutarco", parte("cocina", "listo", "preparando")), 403), quiere("mesero en Plutarco", api(juan, "GET", "admin/tablero?sucursal=plutarco"), 403)]);
await si("ningún aparato llega a las ventas, la caja, los precios, los códigos ni los aparatos", [tableta, juan].flatMap((p) => [quiere("ventas", api(p, "GET", "admin/data?kind=stats"), 401), quiere("caja", api(p, "GET", "admin/caja"), 401), quiere("banco", api(p, "POST", "admin/caja", { banco: null }), 401), quiere("precios", api(p, "POST", "admin/update", { kind: "menuItem", id: 1, prices: [1] }), 401), quiere("códigos", api(p, "POST", "admin/codigos", { sucursal: "cubitos", numero: 1 }), 401), quiere("aparatos", api(p, "GET", "admin/aparatos?sucursal=cubitos"), 401), quiere("sacar un código", api(p, "POST", "admin/aparatos", { sucursal: "cubitos", puesto: "mesero", nombre: "x" }), 401)]));
const nadie = await abrir(390, 844); await si("sin vincular no se ve nada", [quiere("tablero", api(nadie, "GET", "admin/tablero?sucursal=cubitos"), 401), quiere("avisos en vivo", api(nadie, "POST", "_realtime/token", {}), 401), quiere("basura", api(nadie, "POST", "aparato/vincular", { pase: 5 }), 400), quiere("vacío", api(nadie, "POST", "aparato/vincular", { pase: "" }), 404)]);
{ const c = await b.newContext(); await c.addCookies([{ name: "brisas_aparato", value: "x".repeat(43), domain: "localhost", path: "/" }]); const p = await c.newPage(); await si("ni con una llave inventada", [quiere("tablero", api(p, "GET", "admin/tablero?sucursal=cubitos"), 401)]); await c.close(); }

console.log("7. El mismo aparato cambia de puesto");
const paraBarra = await sacar("Barra", "Tableta de la barra"); await tableta.goto(`${LAB}/vincular#${paraBarra.replace(" ", "")}`); await tableta.getByRole("button", { name: "Vincular" }).tap(); await tableta.waitForURL("**/barra"); ver(true, "la tableta pasa de la cocina a la barra");
await listo("y en la lista sale una sola vez", async () => { const t = await dueno.locator("article li h3").allInnerTexts(); return t.join() === "Teléfono de Juan,Tableta de la barra"; });

console.log("8. El dueño lo quita");
const renglon = dueno.locator("article li", { hasText: "Tableta de la barra" }); await renglon.getByRole("button", { name: "Quitar Tableta de la barra" }).tap(); await dueno.waitForTimeout(200); await renglon.scrollIntoViewIfNeeded(); await foto(dueno, "8-quitar"); await renglon.getByRole("button", { name: "Dejarlo" }).tap(); ver((await sql`select count(*)::int as n from aparatos`)[0].n === 2, "«Dejarlo» no quita nada");
await renglon.getByRole("button", { name: "Quitar Tableta de la barra" }).tap(); await renglon.getByRole("button", { name: "Quitarlo" }).tap(); const t1 = Date.now(); await tableta.waitForURL("**/login", { timeout: 8000 }); ver(true, `la tableta se sale sola (${Date.now() - t1} ms)`); await tableta.waitForTimeout(500); await foto(tableta, "9-fuera");
await si("y por la API tampoco", [quiere("tablero", api(tableta, "GET", "admin/tablero?sucursal=cubitos"), 401)]); await listo("el dueño ve que ya no está", async () => (await dueno.locator("article li").count()) === 1 && /ya no puede entrar/.test(await aviso(dueno).innerText())); await juan.waitForTimeout(500); ver(juan.url().endsWith("/cocina"), "los demás siguen trabajando");
await tableta.getByRole("link", { name: "Vincular este aparato" }).tap(); await tableta.waitForURL("**/vincular"); ver(true, "desde ahí se puede vincular otra vez");

console.log("9. Una tableta donde se quedó abierta la cuenta del dueño");
const vieja = await abrir(1180, 820, true); await vieja.goto(`${LAB}/cocina`); await vieja.getByRole("button", { name: "Menú" }).waitFor(); const paraVieja = await sacar("Cocina", "Tableta vieja"); await vieja.goto(`${LAB}/vincular#${paraVieja.replace(" ", "")}`); await vieja.getByText("Aquí está abierta la cuenta del dueño").waitFor(); await vieja.getByRole("button", { name: "Vincular" }).tap(); await vieja.waitForURL("**/cocina"); await vieja.locator("ul li").first().waitFor(); await vieja.waitForTimeout(1500);
ver((await vieja.getByRole("button", { name: "Menú" }).count()) === 0 && !(await vieja.context().cookies()).some((c) => c.name === "floot_built_app_session" && c.value), "al vincularla se cierra la cuenta"); await si("y ya no llega a las ventas", [quiere("ventas", api(vieja, "GET", "admin/data?kind=stats"), 401)]);
await vieja.reload(); await vieja.locator("ul li").first().waitFor(); ver(vieja.url().endsWith("/cocina"), "al recargar sigue vinculada");

ver(!errores.length, "sin errores de JavaScript " + errores.join(" | ")); await b.close(); await sql.end(); console.log(mal ? `\n${mal} por corregir` : "\nTodo bien"); process.exit(0);
