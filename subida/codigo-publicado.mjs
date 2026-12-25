// ¿Lo publicado es el código nuevo? Abre las pantallas del restaurante sin entrar y busca frases nuevas (y las viejas que ya no deben estar) en los .js que bajan.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const APP = "https://las-brisas-del-guero.floot.app";
const NUEVAS = { "/barra": ["Prepárala en la barra", "Nada por preparar. Lo que mandes a la barra", "Por preparar"], "/mesas": ["Todo atendido. Aquí sale lo que pidan las mesas"], "/aparatos": ["hace lo mismo que el mesero, con las comandas en grande"], "/cocina": ["Cuando el mesero mande algo para la cocina"] };
const VIEJAS = ["Ve nada más lo que sale de la barra.", "Ve las mesas, la cocina y la barra. Confirma, entrega y cobra."];
const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } }); const codigo = new Map(); let mal = 0;
await Promise.all(Object.keys(NUEVAS).map(async (ruta) => { const c = await b.newContext(); const p = await c.newPage(); const leyendo = []; p.on("response", (r) => { if (/\.js(\?|$)/.test(r.url())) leyendo.push(r.text().then((t) => codigo.set(r.url(), t)).catch(() => {})); }); await p.goto(APP + ruta, { waitUntil: "load", timeout: 45000 }); await p.waitForTimeout(3000); await Promise.all(leyendo); await c.close(); }));
const todo = [...codigo.values()].join("\n").replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
console.log(`${codigo.size} archivos .js, ${Math.round(todo.length / 1024)} KB`);
for (const f of Object.values(NUEVAS).flat()) { const hay = todo.includes(f); if (!hay) mal++; console.log(hay ? "✓ está:" : "✗ FALTA:", f); }
for (const f of VIEJAS) { const hay = todo.includes(f); if (hay) mal++; console.log(hay ? "✗ SIGUE:" : "✓ ya no está:", f); }
await b.close(); console.log(mal ? `${mal} mal` : "Es el código nuevo"); process.exit(mal ? 1 : 0);
