import { chromium, conectarTelefono, LAB, qr, sql } from "./aparatos.mjs";
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, hasTouch: true }); await conectarTelefono(ctx); const p = await ctx.newPage();
p.on("console", (m) => console.log("consola", m.type(), m.text().slice(0, 300))); p.on("pageerror", (e) => console.log("ERROR", e.message)); p.on("requestfailed", (r) => console.log("falló", r.url().slice(0, 120), r.failure()?.errorText)); p.on("response", (r) => r.status() >= 400 && console.log(r.status(), r.url().slice(0, 120)));
await p.goto(`${LAB}/__entrar`); await p.goto(`${LAB}/__escenario`); const url = await qr(6); await p.evaluate((u) => { tel.src = u; mesero.src = "/mesas"; cocina.src = "/cocina"; }, url); await p.waitForTimeout(4000);
await p.screenshot({ path: "../vistas/escenario.png" }); console.log(p.frames().map((f) => f.url())); await b.close(); await sql.end();
