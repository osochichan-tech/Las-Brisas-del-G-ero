// Con internet lento, el letrero de "Cargando" (o el de que falló) es lo único que hay: se tiene que leer aunque la
// imagen del fondo no haya llegado. node cargando.mjs [carpeta]
import { mkdirSync } from "node:fs"; import { aparato, chromium, sql } from "./aparatos.mjs";
const V = process.argv[2] ?? "../vistas/cargando"; mkdirSync(V, { recursive: true });
const b = await chromium.launch(); let mal = 0;
const contraste = (e) => { // contra el color de fondo, sin contar la imagen
  const luz = (c) => { const [r, g, b] = c.map((x) => (x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const rgb = (c) => c.match(/[\d.]+/g).map(Number); let f = e; while (rgb(getComputedStyle(f).backgroundColor)[3] === 0) f = f.parentElement;
  const [a, z] = [luz(rgb(getComputedStyle(e).color).slice(0, 3)), luz(rgb(getComputedStyle(f).backgroundColor).slice(0, 3))].sort((x, y) => y - x); return Math.round(((a + 0.05) / (z + 0.05)) * 10) / 10;
};
await Promise.all(["/mesas", "/cocina", "/barra"].flatMap((ruta) => [["cargando", /^Cargando/, () => {}], ["sin internet", /^No se pudieron leer/, (r) => r.abort()]].map(async ([como, letrero, responde]) => {
  const p = await aparato(b, 820, 700, ruta); await p.route("**/_api/admin/tablero*", responde); await p.route("**/*.webp", (r) => r.abort()); await p.reload();
  const l = p.getByText(letrero); await l.waitFor({ timeout: 25_000 }); await p.waitForTimeout(300); const c = await l.evaluate(contraste); await p.screenshot({ path: `${V}/${ruta.slice(1)}-${como.replace(" ", "-")}.png` });
  if (c < 4.5) mal++; console.log(`${c < 4.5 ? "✗" : "✓"} ${ruta}, ${como}: «${await l.innerText()}» contrasta ${c} a 1`); await p.context().close();
})));
await b.close(); await sql.end(); console.log(mal ? `\n${mal} por corregir` : "\nTodo bien"); process.exit(mal ? 1 : 0);
