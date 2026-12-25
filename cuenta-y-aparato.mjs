// Un teléfono vinculado que además tiene abierta la cuenta del dueño: la app pregunta las dos cosas a la vez y pueden contestar en
// cualquier orden. Pase lo que pase, el dueño se queda en la pantalla que pidió; y un aparato sin cuenta no espera a nadie.
import { chromium, LAB, sql } from "./aparatos.mjs";
let mal = 0; const ver = (bien, que) => { if (!bien) mal++; console.log(`${bien ? "✓" : "✗"} ${que}`); };
await sql`truncate aparatos restart identity`; const b = await chromium.launch();
const nuevo = async () => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); c.setDefaultTimeout(6000); await c.addInitScript(() => localStorage.setItem("brisas-sucursal", "cubitos")); return c; };
const sacar = async (p, puesto, nombre) => { await p.goto(`${LAB}/aparatos`); await p.getByRole("radio", { name: new RegExp("^" + puesto) }).check({ force: true }); await p.getByLabel("¿Cómo le dicen a ese aparato?").fill(nombre); await p.getByRole("button", { name: "Sacar el código" }).tap(); await p.getByRole("img", { name: /Código QR para vincular/ }).waitFor(); return (await p.locator("main").innerText()).match(/\b([2-9a-hjkmnp-z]{4}) ([2-9a-hjkmnp-z]{4})\b/).slice(1).join(""); };
const vincular = async (c, pase) => { const p = await c.newPage(); await p.goto(`${LAB}/vincular#${pase}`); await p.getByRole("button", { name: "Vincular" }).tap(); await p.waitForURL(/mesas|cocina/); await p.close(); };
const duena = await nuevo(); const d = await duena.newPage(); await d.goto(`${LAB}/__entrar`);
const dos = await nuevo(), solo = await nuevo(), cocina = await nuevo();
await vincular(dos, await sacar(d, "Mesero", "Con cuenta")); await vincular(solo, await sacar(d, "Mesero", "Sin cuenta")); await vincular(cocina, await sacar(d, "Cocina", "Cocina"));
{ const p = await dos.newPage(); await p.goto(`${LAB}/__entrar`); await p.close(); }

/** Abre la ruta con una de las dos respuestas atrasada; regresa dónde quedó. */
const abrir = async (c, ruta, lenta, ms = 700) => { const p = await c.newPage(); await p.route(`**/_api/${lenta}`, async (r) => { await new Promise((x) => setTimeout(x, ms)); await r.continue().catch(() => {}); }); await p.goto(LAB + ruta); await p.waitForTimeout(ms + 700); const donde = new URL(p.url()).pathname; const dice = (await p.locator("h1").first().innerText()).replace(/\s+/g, " "); await p.close(); return { donde, dice }; };
const casos = []; for (const ruta of ["/admin", "/aparatos", "/mesas/qr", "/mesas"]) for (const lenta of ["auth/session", "aparato/sesion"]) casos.push([ruta, lenta]);
const salen = await Promise.all(casos.map(([ruta, lenta]) => abrir(dos, ruta, lenta)));
casos.forEach(([ruta, lenta], i) => ver(salen[i].donde === ruta, `con cuenta y vinculado, ${ruta} con ${lenta} lenta: ${salen[i].donde} («${salen[i].dice}»)`));
// Sin cuenta, la app pregunta dos veces por ella antes de rendirse. Mientras, solo se ve "Entrando…"
const regresa = async (ruta) => { const p = await solo.newPage(); const vistos = new Set(); await p.route("**/_api/auth/session", async (r) => { await new Promise((x) => setTimeout(x, 300)); await r.continue().catch(() => {}); }); await p.goto(LAB + ruta, { waitUntil: "commit" }); const fin = Date.now() + 6000; while (Date.now() < fin && new URL(p.url()).pathname !== "/mesas") { const h = await p.locator("h1").first().innerText({ timeout: 80 }).catch(() => ""); if (h && new URL(p.url()).pathname === ruta) vistos.add(h.replace(/\s+/g, " ").trim()); await p.waitForTimeout(40); } const donde = new URL(p.url()).pathname; await p.close(); return { donde, vistos: [...vistos] }; };
const sinCuenta = await Promise.all(["/admin", "/aparatos", "/mesas/qr"].map(regresa)); ver(sinCuenta.every((x) => x.donde === "/mesas"), `vinculado y sin cuenta, lo del dueño lo regresa a Mesas: ${sinCuenta.map((x) => x.donde).join(", ")}`); const vistos = [...new Set(sinCuenta.flatMap((x) => x.vistos))]; ver(vistos.length === 1 && vistos[0] === "Entrando…", `y mientras solo ve: ${vistos.join(" / ")}`);

// La tableta de la cocina no debe depender de la pregunta de la cuenta, que a ella no le sirve
{ const p = await cocina.newPage(); await p.route("**/_api/auth/session", () => {}); const t0 = Date.now(); await p.goto(`${LAB}/cocina`); const salio = await p.getByRole("heading", { level: 1, name: /Cocina/ }).waitFor({ timeout: 3000 }).then(() => true, () => false); ver(salio, `la cocina abre aunque la pregunta de la cuenta nunca conteste (${Date.now() - t0} ms)`); await p.close(); }
await sql`truncate aparatos restart identity`; await sql.end(); await b.close(); console.log(mal ? `\n${mal} mal` : "\nTodo bien"); process.exit(mal ? 1 : 0);
