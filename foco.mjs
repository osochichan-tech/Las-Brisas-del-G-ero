// Quien usa teclado tiene que ver dónde está: al avanzar y regresar con Tab, lo enfocado no puede quedar debajo de la
// barra de arriba ni de las pestañas de abajo. node foco.mjs
import { aparato, chromium, sql } from "./aparatos.mjs";
const b = await chromium.launch(); let mal = 0;
const tapado = () => {
  const e = document.activeElement; if (!e || e === document.body || e.closest("header, nav, [role=status]")) return null;
  const r = e.getBoundingClientRect(); const x = r.left + r.width / 2;
  const cubre = [r.top + 2, r.top + r.height / 2, r.bottom - 2].filter((y) => { const arriba = document.elementFromPoint(x, y); return !arriba || !(e.contains(arriba) || arriba.contains(e)); }).length;
  return cubre ? `${e.innerText?.replace(/\s+/g, " ").slice(0, 30) || e.tagName} (${Math.round(r.top)} a ${Math.round(r.bottom)})` : null;
};
await Promise.all([["/mesas", 390, 844], ["/barra", 390, 844], ["/barra", 1180, 820], ["/mesas", 820, 1180], ["/cocina", 820, 700], ["/admin", 390, 844], ["/aparatos", 390, 844]].map(async ([ruta, w, h]) => {
  const p = await aparato(b, w, h, ruta); await p.locator("main button, main a, main summary").first().waitFor({ timeout: 8000 }); await p.waitForTimeout(700); const malos = new Set();
  for (const tecla of ["Tab", "Shift+Tab"]) for (let i = 0; i < 45; i++) { await p.keyboard.press(tecla); await p.waitForTimeout(15); const t = await p.evaluate(tapado); if (t) malos.add(`${tecla}: ${t}`); }
  if (malos.size) mal++; console.log(`${malos.size ? "✗" : "✓"} ${ruta} de ${w} de ancho${malos.size ? `: ${[...malos].join("; ")}` : ""}`); await p.context().close();
}));
await b.close(); await sql.end(); console.log(mal ? `\n${mal} por corregir` : "\nTodo bien"); process.exit(mal ? 1 : 0);
