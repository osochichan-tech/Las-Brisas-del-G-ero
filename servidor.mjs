import http from "node:http"; import { registerHooks } from "node:module"; import { readFile } from "node:fs/promises"; import { existsSync } from "node:fs"; import superjson from "superjson";
const REPO = "/home/user/las-brisas-del-g-ero/assets";
const CDN = { "roboto-serif-cinta.woff2": "fonts/roboto-serif-cinta.woff2", "libre-franklin-variable.woff2": "fonts/libre-franklin-variable.woff2", "madera.webp": "img/madera.webp", "logo.png": "img/logo-brisas.png" };
const ARTE = new URL("./arte/", import.meta.url).pathname;
const TIPOS = { woff2: "font/woff2", webp: "image/webp", png: "image/png", js: "text/javascript", css: "text/css", html: "text/html" };

// Las pruebas inventan comandas de hace dos horas. De madrugada esas serían de ayer, y las pantallas solo enseñan lo de hoy.
// A esas horas el laboratorio (nada más él) mide "hoy" en Japón, donde es la tarde.
const horaEnPachuca = Number(new Intl.DateTimeFormat("en", { timeZone: "America/Mexico_City", hour: "numeric", hourCycle: "h23" }).format());
if (horaEnPachuca < 4) registerHooks({
  load(url, contexto, sigue) {
    const modulo = sigue(url, contexto);
    return url.includes("/salida/api/") ? { ...modulo, source: String(modulo.source).replaceAll("AT TIME ZONE 'America/Mexico_City'", "AT TIME ZONE 'Asia/Tokyo'") } : modulo;
  },
});
const s = await import("./salida/api/sesion.mjs");
const modulos = new Map();
const cargar = (ruta) => { if (!modulos.has(ruta)) modulos.set(ruta, import(`./salida/api/app/endpoints/${ruta}.mjs`)); return modulos.get(ruta); };
const vivos = new Set(); let cortado = false; let demora = 0; let falla = 0;
s.escuchar((canal, datos) => vivos.forEach((r) => r.write(`data: ${superjson.stringify({ canal, datos })}\n\n`)));
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`); const p = url.pathname;
  try {
    if (p === "/__vivo") { if (cortado) { res.writeHead(503); return res.end(); } res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" }); res.write("retry: 300\n\n"); vivos.add(res); req.on("close", () => vivos.delete(res)); return; }
    if (p === "/__red") { cortado = url.searchParams.get("corte") === "si"; demora = Number(url.searchParams.get("demora") ?? 0); falla = Number(url.searchParams.get("falla") ?? 0); if (cortado) vivos.forEach((r) => r.end()); return res.end("ok"); }
    if (p === "/__escenario") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return res.end(await readFile("escenario.html")); }
    let r;
    if (p === "/__entrar") r = await s.entrar();
    else if (p.startsWith("/_cdn/static/")) { const pieza = p.split("/").pop().replace(/^[0-9a-f-]{36}-/, ""); const n = CDN[pieza] ?? pieza; const archivo = CDN[pieza] ? `${REPO}/${n}` : ARTE + pieza; if (!existsSync(archivo)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": TIPOS[n.split(".").pop()], "Access-Control-Allow-Origin": "*" }); return res.end(await readFile(archivo)); }
    else if (p.startsWith("/_api/")) {
      const cuerpo = await new Promise((ok) => { const t = []; req.on("data", (d) => t.push(d)); req.on("end", () => ok(Buffer.concat(t))); });
      if (demora) await new Promise((ok) => setTimeout(ok, demora));
      if (falla > 0 && p === "/_api/admin/tablero" && req.method === "POST") { falla--; res.writeHead(500); return res.end(superjson.stringify({ error: "No se pudo guardar" })); }
      const pet = new Request(url, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : cuerpo });
      const ruta = p.slice(6);
      if (ruta === "auth/session") r = await s.sesion(pet);
      else if (ruta === "auth/logout") r = await s.salir();
      else if (ruta === "admin/menu") r = await s.menu();
      else if (ruta === "auth/oauth_authorize") r = new Response(`<!doctype html><title>Google de mentiras</title><button id="si" onclick="opener.postMessage({type:'OAUTH_TOKEN_SUCCESS',token:'buena'},origin)">Entrar</button><button id="mala" onclick="opener.postMessage({type:'OAUTH_TOKEN_SUCCESS',token:'mala'},origin)">Token malo</button><button id="no" onclick="opener.postMessage({type:'OAUTH_ERROR',error:{code:'access_denied',message:'Denied'}},origin)">No</button>`, { headers: { "Content-Type": "text/html" } });
      else r = await (await cargar(`${ruta}_${req.method === "OPTIONS" ? "POST" : req.method}`)).handle(pet);
    } else {
      const f = /^\/(principal|muestras)\.(js|css)$/.test(p) ? p : null; const cual = p === "/__muestra" ? "muestras" : "principal";
      const t = f ? await readFile(`salida/web${f}`) : `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><link rel="stylesheet" href="/${cual}.css"><div id="root"></div><script type="module" src="/${cual}.js"></script></html>`;
      res.writeHead(200, { "Content-Type": `${TIPOS[f ? f.split(".").pop() : "html"]}; charset=utf-8`, "Cache-Control": "no-store" }); return res.end(t);
    }
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) { console.error(p, e); res.writeHead(500); res.end("{}"); }
}).listen(process.env.PUERTO ?? 8790, function () { console.log(`laboratorio en ${this.address().port}`); });
