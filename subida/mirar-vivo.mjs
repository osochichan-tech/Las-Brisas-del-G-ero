// Fotos de lo publicado, sin tocar nada que mande algo al restaurante.
import { readFileSync } from "node:fs"; import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const S = "/tmp/claude-0/s/326391597421/scratchpad", V = `${S}/vistas/ya-en-vivo`, codigos = JSON.parse(readFileSync(`${S}/privado/mesas-reales.json`, "utf8"));
const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } });
const mandados = [];
const abrir = async (url, w, h) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: w < 700 }); c.setDefaultTimeout(15000); const p = await c.newPage(); p.malos = []; p.on("pageerror", (e) => p.malos.push(e.message)); p.on("request", (r) => r.method() === "POST" && !/cloudflareinsights/.test(r.url()) && mandados.push(r.url())); await p.goto(url, { waitUntil: "load", timeout: 60000 }); return p; };
const tel = await abrir(`https://las-brisas-del-g-ero.pages.dev/carta.html?sucursal=plutarco&mesa=2&codigo=${codigos.plutarco[1]}`, 393, 852);
await tel.waitForSelector("[data-carta][data-origen]"); await tel.waitForTimeout(900); await tel.screenshot({ path: `${V}/1-carta.png` });
await tel.locator("[data-abrir-llamada]").tap(); await tel.waitForTimeout(700); await tel.screenshot({ path: `${V}/2-llamar.png` });
const barra = await abrir("https://las-brisas-del-guero.floot.app/barra", 1180, 820); await barra.waitForURL((u) => u.pathname === "/login"); await barra.locator("h1").first().waitFor(); await barra.waitForTimeout(1200); await barra.screenshot({ path: `${V}/3-barra.png` });
console.log("errores:", [...tel.malos, ...barra.malos].filter((m) => !/401/.test(m)).join(" | ") || "ninguno"); console.log("cosas mandadas al restaurante:", mandados.filter((u) => /mesa\//.test(u)).length); await b.close();
