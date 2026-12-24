import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch(); const c = await b.newContext(); await c.addInitScript(() => localStorage.setItem("brisas-sucursal", "cubitos")); const p = await c.newPage();
await p.goto("http://localhost:8790/__entrar"); await p.goto("http://localhost:8790/mesas/qr"); await p.waitForTimeout(900);
await p.pdf({ path: "../vistas/codigos.pdf", preferCSSPageSize: true, printBackground: false }); await b.close();
