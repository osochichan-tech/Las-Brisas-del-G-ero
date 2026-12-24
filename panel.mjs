// La entrada con Google (de mentiras) y el panel del dueño, usados como los usaría el dueño
import { aparato, chromium, LAB, sql } from "./aparatos.mjs";
const b = await chromium.launch(); let mal = 0;
const ver = (bien, que) => { if (!bien) mal++; console.log(`${bien ? "✓" : "✗"} ${que}`); };
const listo = async (que, f, ms = 4000) => { const fin = Date.now() + ms; let x; while (Date.now() < fin) { try { if (await f()) return ver(true, que); } catch (e) { x = e; } await new Promise((r) => setTimeout(r, 40)); } ver(false, que + (x ? ` (${x.message.split("\n")[0]})` : "")); };

// ---------- Entrar ----------
{
  const c = await b.newContext({ viewport: { width: 820, height: 1180 } }); const p = await c.newPage(); p.setDefaultTimeout(5000); const errores = []; p.on("pageerror", (e) => errores.push(e.message));
  await p.goto(`${LAB}/cocina`); await p.waitForURL("**/login"); ver(true, "sin sesión, /cocina manda a entrar");
  const boton = p.getByRole("button", { name: /Google/ }); const error = p.getByRole("alert");
  const abrir = async () => { const [v] = await Promise.all([p.waitForEvent("popup"), boton.click()]); await v.waitForLoadState(); return v; };
  let v = await abrir(); await listo("mientras, el botón dice que espera", async () => (await boton.innerText()) === "Esperando a Google…" && (await boton.getAttribute("aria-disabled")) === "true");
  await v.click("#no"); await listo("Google dice que no", async () => (await error.innerText()) === "Google no dejó entrar. Inténtalo otra vez." && v.isClosed());
  v = await abrir(); ver((await error.innerText()) === "", "al reintentar se borra el error"); await v.click("#mala"); await listo("un permiso que no sirve", async () => (await error.innerText()) === "No se pudo entrar. Inténtalo otra vez.");
  v = await abrir(); await v.close(); await listo("si cierra la ventana, el botón vuelve sin regaño", async () => (await boton.innerText()) === "Continuar con Google" && (await error.innerText()) === "");
  await p.evaluate(() => { window.abrirDeVerdad = window.open; window.open = () => null; }); await boton.click(); await listo("ventana bloqueada: explica qué hacer", async () => (await error.innerText()).startsWith("El navegador no dejó abrir")); await p.evaluate(() => { window.open = window.abrirDeVerdad; });
  await p.evaluate(() => window.postMessage({ type: "OAUTH_TOKEN_SUCCESS", token: "buena" }, "*")); await p.waitForTimeout(400); ver(p.url().endsWith("/login"), "un mensaje suelto, sin ventana abierta, no entra");
  v = await abrir(); await v.click("#si"); await p.waitForURL("**/cocina"); ver(true, "entra y regresa a la cocina, no a la página pública");
  await p.goto(`${LAB}/login`); await p.waitForURL("**/admin"); ver(true, "si ya entró, /login lo pasa al panel");
  await p.getByRole("button", { name: "Menú" }).click(); await p.getByRole("button", { name: "Salir" }).click(); await p.waitForURL("**/login"); ver(true, "Salir cierra la sesión");
  ver(!errores.length, "sin errores al entrar " + errores.join(" | ")); await c.close();
}

// ---------- El panel ----------
const p = await aparato(b, 1180, 820, "/admin"); p.context().setDefaultTimeout(5000);
const ir = (n) => p.locator("nav[aria-label='Secciones del panel']").getByRole("button", { name: n }).tap();
const aviso = p.getByRole("status").last(); const dice = (t) => async () => (await aviso.innerText()).includes(t);
const estado = async (tabla, id) => (await sql`select status from ${sql(tabla)} where id = ${id}`)[0].status;
await p.locator("article").first().waitFor();

const mariana = p.locator("article", { hasText: "Mariana Torres" }); const idM = (await sql`select id from orders where customer_name = 'Mariana Torres'`)[0].id;
ver((await mariana.locator("a").getAttribute("href")) === "https://wa.me/527710000000", "WhatsApp va al número del cliente");
ver((await p.locator("article", { hasText: "Mesa " }).count()) === 0, "los pedidos de las mesas no se mezclan aquí");
await mariana.getByRole("button", { name: "Empezar a preparar" }).tap(); await listo("empieza a prepararse y avisa", dice("El pedido de Mariana Torres ya se está preparando"));
await listo("se guardó y cambió el botón", async () => (await estado("orders", idM)) === "preparando" && (await mariana.getByRole("button", { name: "Ya está listo" }).isVisible()));
await aviso.getByRole("button", { name: "Deshacer" }).last().tap(); await listo("Deshacer lo regresa", async () => (await estado("orders", idM)) === "nuevo" && (await mariana.getByRole("button", { name: "Empezar a preparar" }).isVisible()));
await mariana.getByRole("button", { name: "Cancelar" }).tap(); await listo("cancelar", async () => (await estado("orders", idM)) === "cancelado"); await aviso.getByRole("button", { name: "Deshacer" }).last().tap(); await listo("y deshacer la cancelación", async () => (await estado("orders", idM)) === "nuevo" && (await mariana.getByRole("button", { name: "Empezar a preparar" }).isVisible()));

await p.context().setOffline(true); await mariana.getByRole("button", { name: "Empezar a preparar" }).tap(); await p.waitForTimeout(700);
const sinRed = await aviso.innerText(); await p.context().setOffline(false); await p.waitForTimeout(900);
ver(sinRed.includes("No se guardó. Revisa el internet.") && (await estado("orders", idM)) === "nuevo", "sin internet avisa, y no se guarda solo después");

await ir("Reservaciones"); const lupita = p.locator("article", { hasText: "Lupita" }); const idL = (await sql`select id from reservations where name = 'Lupita Ramírez'`)[0].id;
await lupita.getByRole("button", { name: "Confirmar" }).tap(); await listo("confirma la reservación", async () => (await estado("reservations", idL)) === "confirmada" && (await lupita.innerText()).includes("Confirmada"));
await listo("la cuenta de pendientes baja", async () => !(await p.locator("nav[aria-label='Secciones del panel']").getByRole("button", { name: "Reservaciones" }).innerText()).match(/\d/));

await ir("Reseñas"); const andrea = p.locator("article", { hasText: "Andrea" }); const idA = (await sql`select id from reviews where name = 'Andrea'`)[0].id;
await andrea.getByRole("button", { name: "Publicar" }).tap(); await listo("publica la reseña", async () => (await estado("reviews", idA)) === "publicada" && !(await andrea.getByRole("button", { name: "Publicar" }).isVisible()));
await andrea.getByRole("button", { name: "Ocultar" }).tap(); await listo("la oculta", async () => (await estado("reviews", idA)) === "rechazada");

await ir("Carta"); await p.getByLabel("Buscar un platillo").fill("brisas"); const fila = p.locator("li", { hasText: "A las brisas" }).first(); const campo = fila.getByRole("textbox"); const antes = await campo.inputValue();
ver(!(await fila.getByRole("button", { name: "Guardar" }).isVisible()), "Guardar solo sale si cambió algo");
await campo.fill("hola"); ver((await campo.getAttribute("aria-invalid")) === "true" && (await fila.getByRole("button", { name: "Guardar" }).getAttribute("aria-disabled")) === "true", "un precio que no es número no se puede guardar");
await campo.fill(antes.replace(/\d+/, "")); ver((await campo.getAttribute("aria-invalid")) === "true", "un precio vacío tampoco (no lo vuelve cero)");
const nuevo = antes.replace(/\d+/, "111"); await campo.fill(nuevo); await campo.press("Enter"); await listo("guarda el precio con Enter", async () => (await sql`select 1 from menu_items where prices->>0 = '111'`).length === 1 && (await campo.inputValue()) === nuevo);
ver((await sql`select prices from menu_items where prices->>0 = '111'`)[0].prices.join(" / ") === nuevo, "los otros tamaños siguen ahí");
await aviso.getByRole("button", { name: "Deshacer" }).last().tap(); await listo("Deshacer regresa el precio", async () => (await campo.inputValue()) === antes);
const casilla = fila.getByLabel("Disponible"); await casilla.tap(); await listo("se puede marcar agotado", async () => !(await casilla.isChecked()) && (await fila.getAttribute("data-agotado")) === "true");
await p.getByLabel("Buscar un platillo").fill("zzz"); await listo("búsqueda sin resultados", async () => p.getByText("No hay ningún platillo con ese nombre.").isVisible());

await ir("Números"); await p.locator("table").first().waitFor(); const [t] = await sql`select count(*)::int n, sum(total)::int s from orders where status <> 'cancelado'`;
const suma = await p.locator("table").first().locator("td").evaluateAll((l) => l.reduce((s, x) => s + Number(x.innerText.replace(/\D/g, "")), 0)); const frase = await p.locator("main p").first().innerText();
ver(suma === t.s && frase.includes(`${t.n} pedidos`) && frase.includes(`$${t.s.toLocaleString("es-MX")}`), `las cuentas salen: ${t.n} pedidos, $${t.s} (barras: $${suma})`);

// ---------- Se queda abierto todo el día ----------
const preguntas = []; p.on("request", (r) => r.url().endsWith("/auth/session") && preguntas.push(r.url())); await p.evaluate(() => window.dispatchEvent(new Event("visibilitychange"))); await listo("al volver a la pantalla renueva la sesión", async () => preguntas.length === 1);
const sesiones = p.context().cookies.bind(p.context()); const vence = (await sesiones())[0]?.expires; await p.waitForTimeout(1100); await p.evaluate(() => window.dispatchEvent(new Event("visibilitychange"))); await listo("y la galleta dura más", async () => (await sesiones())[0].expires > vence);
ver(!p.errores.filter((e) => !e.includes("ERR_INTERNET_DISCONNECTED") && !e.includes("Failed to fetch")).length, "sin errores en el panel " + p.errores.join(" | "));
await b.close(); await sql.end(); console.log(mal ? `\n${mal} por corregir` : "\nTodo bien");
