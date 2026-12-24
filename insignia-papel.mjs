// La hoja de códigos impresa desde el navegador del dueño, con la insignia puesta
import { readFileSync } from "node:fs"; import { chromium, LAB } from "./aparatos.mjs"; const HTML = readFileSync("../insignia.html", "utf8").trim();
const b = await chromium.launch(); const c = await b.newContext(); await c.addInitScript((html) => { localStorage.setItem("brisas-sucursal", "cubitos"); addEventListener("DOMContentLoaded", () => document.body.insertAdjacentHTML("beforeend", html)); }, HTML);
const p = await c.newPage(); await p.goto(`${LAB}/__entrar`); await p.goto(`${LAB}/mesas/qr`); await p.locator("svg").first().waitFor(); await p.waitForTimeout(900); await p.pdf({ path: "../vistas/insignia-papel.pdf", preferCSSPageSize: true, printBackground: false }); await b.close();
