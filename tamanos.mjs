// Mesas, Cocina, Panel y QR en tableta parada y computadora: node tamanos.mjs <carpeta>
import { chromium, LAB } from "./aparatos.mjs"; const V = process.argv[2];
const b = await chromium.launch(); const c0 = await b.newContext(); const r = await c0.request.get(`${LAB}/__entrar`); const estado = await c0.storageState();
await Promise.all([[768, 1024], [820, 1180], [1366, 768], [1920, 1080]].flatMap(([w, h]) => ["mesas", "cocina", "barra", "admin", "mesas/qr", "aparatos"].map(async (ruta) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, storageState: estado }); await c.addInitScript(() => localStorage.setItem("brisas-sucursal", "cubitos"));
  const p = await c.newPage(); p.on("pageerror", (e) => console.log(ruta, w, e.message)); await p.goto(`${LAB}/${ruta}`); 
  await p.waitForFunction(() => document.querySelector("main") && !/Entrando|Cargando/.test(document.body.innerText)); await p.waitForTimeout(900); // ya con lo suyo
  await p.mouse.click(5, h - 5); await p.waitForTimeout(400);
  const ancho = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ancho > 0) console.log("¡se desborda!", ruta, w, ancho);
  await p.screenshot({ path: `${V}/t-${ruta.replace("/", "-")}-${w}.png` }); await c.close(); })));
await b.close(); process.exit(0);
