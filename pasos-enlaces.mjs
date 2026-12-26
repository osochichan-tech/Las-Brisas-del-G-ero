// Los enlaces que se le dan a cada quien: qué ve en cada uno. node pasos-enlaces.mjs [carpeta de capturas]
import { chromium, LAB, sql } from "./aparatos.mjs"; import { mkdirSync, readFileSync } from "node:fs";
const V = process.argv[2] ?? "../vistas/enlaces"; mkdirSync(V, { recursive: true });
let mal = 0; const ver = (bien, que) => { if (!bien) mal++; console.log(`${bien ? "✓" : "✗"} ${que}`); };
const abrirDueno = readFileSync("vincular.mjs", "utf8").match(/const abrir = async[^\n]+/)[0];   // la misma forma de entrar que usa la otra prueba
await sql`truncate aparatos restart identity`;
const b = await chromium.launch(); const errores = [];
const abrir = new Function("b", "errores", "LAB", `${abrirDueno.replace("const abrir =", "return")}`)(b, errores, LAB);
const titulo = async (p) => { await p.waitForTimeout(900); return `${new URL(p.url()).pathname} «${(await p.locator("h1, h2").first().innerText()).replace(/\s+/g, " ").trim()}»`; };
const dueno = await abrir(390, 844, true);
console.log("El dueño, con su cuenta abierta"); for (const r of ["/login", "/admin", "/mesas", "/barra", "/cocina", "/aparatos", "/mesas/qr"]) { await dueno.goto(LAB + r); console.log(`  ${r} → ${await titulo(dueno)}`); }
await dueno.goto(`${LAB}/mesas`); await dueno.getByRole("button", { name: "Menú" }).tap(); console.log("  su menú:", (await dueno.getByRole("navigation", { name: "Pantallas del restaurante" }).innerText()).split("\n").filter(Boolean).join(", "));
console.log("Alguien sin vincular"); const nadie = await abrir(390, 844); for (const r of ["/mesas", "/cocina", "/vincular"]) { await nadie.goto(LAB + r); console.log(`  ${r} → ${await titulo(nadie)}`); } await nadie.goto(`${LAB}/login`); console.log("  /login dice:", (await nadie.locator("main, body").first().innerText()).replace(/\s*\n\s*/g, " | ")); await nadie.screenshot({ path: `${V}/login.png` });
for (const [puesto, nombre, suya] of [["Mesero", "Teléfono de Juan", "/mesas"], ["Barra", "Tableta de la barra", "/barra"], ["Cocina", "Tableta de la cocina", "/cocina"]]) {
  await dueno.goto(`${LAB}/aparatos`); await dueno.getByRole("radio", { name: new RegExp("^" + puesto) }).check({ force: true }); await dueno.getByLabel("¿Cómo le dicen a ese aparato?").fill(nombre); await dueno.getByRole("button", { name: "Sacar el código" }).tap();
  await dueno.getByRole("img", { name: /Código QR/ }).waitFor(); const letras = (await dueno.locator("p").filter({ hasText: /^[2-9a-hjkmnp-z]{4} [2-9a-hjkmnp-z]{4}$/ }).innerText()); if (puesto === "Mesero") await dueno.screenshot({ path: `${V}/boleto.png` });
  const suyo = await abrir(390, 844); await suyo.goto(`${LAB}/vincular`); await suyo.getByLabel("Escribe el código").fill(letras); await suyo.getByRole("button", { name: "Vincular" }).tap(); await suyo.waitForURL(`**${suya}`); ver(true, `${puesto}: escribe el código en /vincular, toca «Vincular» y cae en ${await titulo(suyo)}`);
  for (const r of [suya, "/login", "/vincular", "/"]) { await suyo.goto(LAB + r).catch(() => {}); console.log(`     mañana abre ${r} → ${await titulo(suyo).catch((e) => "(sale de la app) " + suyo.url())}`); }
}
ver(errores.length === 0, `sin errores en las páginas ${errores.slice(0, 2)}`); await b.close(); process.exit(mal ? 1 : 0);
