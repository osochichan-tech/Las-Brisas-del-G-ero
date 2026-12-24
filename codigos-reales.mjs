// Pone en el laboratorio los códigos reales y saca un PDF por sucursal, de la misma página /mesas/qr que ve el dueño.
import { readFileSync } from "node:fs"; import { chromium, LAB, sql } from "./aparatos.mjs";
const REALES = JSON.parse(readFileSync("../privado/mesas-reales.json", "utf8"));
await sql`truncate orders, llamadas, mesas, aparatos restart identity cascade`;
for (const [sucursal, codigos] of Object.entries(REALES)) for (const [i, codigo] of codigos.entries()) await sql`insert into mesas ${sql({ sucursal, numero: i + 1, codigo })}`;
await sql.end(); const b = await chromium.launch();
await Promise.all(Object.keys(REALES).map(async (sucursal) => {
  const c = await b.newContext(); await c.addInitScript((s) => localStorage.setItem("brisas-sucursal", s), sucursal); const p = await c.newPage();
  await p.goto(`${LAB}/__entrar`); await p.goto(`${LAB}/mesas/qr`); await p.getByRole("button", { name: `Imprimir los ${REALES[sucursal].length} códigos` }).waitFor();
  await p.evaluate(() => Promise.all([...document.images].map((i) => (i.loading = "eager", i.decode().catch(() => {}))))); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  await p.pdf({ path: `../privado/codigos-qr-${sucursal}.pdf`, preferCSSPageSize: true, printBackground: false });
}));
await b.close(); console.log("listo");
