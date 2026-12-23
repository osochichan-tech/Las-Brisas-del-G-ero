// Las pantallas de muestra, abiertas y usadas una por una (sin servidor: todo sale de la memoria)
import { chromium, LAB } from "./aparatos.mjs";
const b = await chromium.launch(); let mal = 0; const ver = (bien, que) => { if (!bien) mal++; console.log(`${bien ? "✓" : "✗"} ${que}`); };
const abrir = async (pagina, n, w = 1180, h = 820) => { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }); const p = await c.newPage(); p.setDefaultTimeout(4000); p.errores = []; p.on("pageerror", (e) => p.errores.push(e.message)); p.on("console", (m) => m.type() === "error" && p.errores.push(m.text())); await p.goto(`${LAB}/__muestra?pagina=${pagina}&n=${n}`); await p.waitForTimeout(600); return p; };
const lista = await (await abrir("mesas", 0)).evaluate(() => window.muestras); console.log(lista.map((m) => `${m.pagina}: ${m.title}`).join(" · "));
await Promise.all(lista.map(async ({ pagina, n, title }) => { const p = await abrir(pagina, n); if (title === "No se pudo leer") await p.waitForTimeout(8000); await p.screenshot({ path: `../vistas/muestra-${pagina}-${n}.png` }); const falta = await p.evaluate(() => window.sinFixture); const texto = await p.locator("body").innerText();
  // Una muestra que se queda cargando, o que falla sin querer, no sirve: solo pueden hacerlo las que son de eso
  if (/Cargando|Entrando/.test(texto) !== (title === "Leyendo")) falta.push("se quedó cargando"); if (/No se pud/.test(texto) !== (title === "No se pudo leer")) falta.push("no se pudo leer");
  ver(!falta.length && !p.errores.length && texto.length > 20, `${pagina} — ${title} ${[...falta, ...p.errores].join(" | ")}`); await p.context().close(); }));

const p = await abrir("mesas", 0); const aviso = p.getByRole("status").last(); const fila = (t) => p.locator("li[data-tipo]", { hasText: t });
await fila("Mesa 4").getByRole("button", { name: "Mandar a cocina y barra" }).tap(); await p.waitForTimeout(400); ver((await fila("Mesa 4").count()) === 0, "mandarla la quita de la lista");
await aviso.getByRole("button", { name: "Deshacer" }).last().tap(); await p.waitForTimeout(400); ver((await fila("Mesa 4").count()) === 1, "Deshacer la regresa");
await fila("Mesa 4").getByRole("button", { name: "Corregir" }).tap(); await p.getByRole("button", { name: "Cancelar la comanda" }).tap().catch(() => {}); await p.waitForTimeout(400); const cancelada = (await fila("Mesa 4").count()) === 0; if (cancelada) { await aviso.getByRole("button", { name: "Deshacer" }).last().tap(); await p.waitForTimeout(400); } ver(cancelada && (await fila("Mesa 4").count()) === 1, "cancelar y deshacer");
if (await p.getByRole("button", { name: "Dejar igual" }).isVisible()) await p.getByRole("button", { name: "Dejar igual" }).tap();
await fila("Mesa 4").getByRole("button", { name: "Mandar a cocina y barra" }).tap(); await p.waitForTimeout(300);
await p.getByRole("button", { name: /Ver .*cuenta/ }).first().tap(); await p.waitForTimeout(700); await p.getByRole("dialog").getByRole("button", { name: /Cobrar|pagó/i }).first().tap(); await p.waitForTimeout(700);
ver((await aviso.innerText()).includes("Mesa 2 pagó") && (await fila("Mesa 2").count()) === 0, "cobrar la mesa 2: " + (await aviso.innerText()).split("\n")[0]);
await aviso.getByRole("button", { name: "Deshacer" }).last().tap(); await p.waitForTimeout(500); ver((await p.locator("button[data-aviso]").nth(1).innerText()).includes("$"), "deshacer el cobro regresa su cuenta");
const z = await abrir("mesas", 0); const antes = await z.locator('li[data-tipo="nueva"]').count(); await z.waitForTimeout(5800); ver((await z.locator('li[data-tipo="nueva"]').count()) === antes + 1, "a los 6 segundos llega un cliente solo"); await z.context().close();
// De una pantalla a otra con la lista de Floot: es el mismo sábado
const irA = async (titulo) => { await p.evaluate((t) => window.irA(window.muestras.find((m) => m.pagina === "mesas" && m.title === t).n), titulo); await p.waitForTimeout(800); };
await irA("Cocina"); ver((await p.locator("article", { hasText: "Mesa 4" }).count()) === 1, "la cocina ya tiene la comanda de la mesa 4");
await irA("Barra"); { const de4 = p.locator("article", { hasText: "Mesa 4" }); ver((await de4.count()) === 1 && /Torre/.test(await de4.innerText()) && !/Mixto/.test(await de4.innerText()), "y la barra, nada más lo suyo"); await de4.getByRole("button", { name: "Ya está" }).tap(); await p.waitForTimeout(400); }
await irA("Mesas"); ver(/Recógela en la barra/.test(await fila("Mesa 4").innerText()), "de regreso, el mesero ve que la 4 se recoge en la barra");
await irA("Panel del dueño"); await p.getByRole("button", { name: "Empezar a preparar" }).first().tap(); await p.waitForTimeout(500); ver(await p.locator("article", { hasText: "Mariana" }).getByRole("button", { name: "Ya está listo" }).isVisible(), "el panel también se puede tocar");
await irA("Códigos QR"); await p.waitForTimeout(400); ver((await p.locator("main svg, article svg, li svg").count()) >= 7, "y la hoja de códigos");
await irA("Mesas"); await p.getByRole("button", { name: "Menú" }).tap(); await p.getByRole("link", { name: "Barra" }).tap(); await p.waitForTimeout(500); ver(/Muestra apagada: .barra/.test(await p.locator("body").innerText()), "por el menú se sale de la muestra, igual que en Floot");
ver(!p.errores.length && !(await p.evaluate(() => window.sinFixture)).length, "sin errores " + p.errores.join(" | ") + (await p.evaluate(() => window.sinFixture)).join(", "));
for (const estacion of ["cocina", "barra"]) { const k = await abrir(estacion, 0); const c0 = await k.locator("article").count(); await k.waitForTimeout(6200); ver((await k.locator("article").count()) === c0 + 1, `en la ${estacion} también llegan solas`); await k.locator("article").first().getByRole("button").first().tap(); await k.waitForTimeout(500); ver((await k.locator("article").count()) === c0, "y se marcan listas"); }
await b.close(); console.log(mal ? `\n${mal} por corregir` : "\nTodo bien"); process.exit(0);
