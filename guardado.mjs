// Que los pagos se quedan aunque se apague el servidor. Se corre dos veces, y en medio se apaga y se prende:
//   node guardado.mjs cobrar     cobra varias mesas de las dos sucursales y apunta cómo quedó la caja
//   node guardado.mjs ver        la vuelve a leer, la compara, y toma la captura del panel del dueño
import { readFileSync, writeFileSync } from "node:fs";
import { BARRA, caja, CERVEZA, comio, descuadres, DUENO, EMPANADA, limpia, MESERO, OTRA_BARRA, paga, quita, toca, TORRE } from "./restaurante.mjs";
import { chromium, LAB, sql } from "./aparatos.mjs";

const APUNTE = "/tmp/caja-antes.json";
const enTexto = (c) => JSON.stringify(c);

if (process.argv[2] === "cobrar") {
  await limpia();
  await comio(3, [TORRE, 1], [EMPANADA, 1]); // $308, entre dos
  await toca(MESERO, paga(3, 154));
  await toca(BARRA, paga(3, 154, "terminal"));

  await comio(5, [CERVEZA, 2]); // $96: se anotó en efectivo y había sido con tarjeta
  const equivocado = paga(5, 96);
  await toca(BARRA, equivocado);
  await toca(BARRA, quita(equivocado.id));
  await toca(BARRA, paga(5, 96, "terminal"));

  await comio(1, [TORRE, 2]);
  await toca(MESERO, paga(1, 520, "transferencia"));

  // Como si hubieran sido a la hora de la comida
  await sql`update pagos p set created_at = created_at - interval '10 hours' + n * interval '13 minutes' from (select id, row_number() over (order by created_at) as n from pagos) t where t.id = p.id`;
  writeFileSync(APUNTE, enTexto(await caja()));
  console.log(`apuntado: ${(await caja()).pagos.length} pagos`);
} else {
  const ahora = await caja();
  const igual = enTexto(ahora) === readFileSync(APUNTE, "utf8");
  console.log(igual ? `✓ después de apagar y prender, los ${ahora.pagos.length} pagos siguen idénticos` : "✗ la caja cambió");
  const mal = await descuadres();
  console.log(mal.length ? `✗ no cuadra: ${JSON.stringify(mal)}` : "✓ y todo cuadra");

  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1100, height: 1000 }, deviceScaleFactor: 2 });
  await c.addCookies(DUENO.split("; ").map((x) => ({ name: x.slice(0, x.indexOf("=")), value: x.slice(x.indexOf("=") + 1), url: LAB })));
  const p = await c.newPage();
  await p.goto(`${LAB}/admin`);
  await p.getByRole("button", { name: /^Caja/ }).or(p.getByRole("link", { name: /^Caja/ })).first().click();
  const cubitos = p.locator("[aria-label='Lo que entró hoy en Cubitos']");
  await cubitos.waitFor();
  for (const s of await p.locator("[aria-label^='Lo que entró hoy en'] summary").all()) await s.click();
  await p.mouse.move(0, 0);
  await p.waitForTimeout(500);
  await p.screenshot({ path: "../vistas/caja-guardada.png", fullPage: true });
  await b.close();
}
await sql.end();
