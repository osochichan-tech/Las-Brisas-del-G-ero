/* ==========================================================================
   seo.mjs — Lo que Google (y WhatsApp/Facebook) leen de la página
   --------------------------------------------------------------------------
   Corre con:  node pruebas/seo.mjs      (no necesita navegador ni servidor)

   Revisa en el HTML:
   - dirección "canónica" (cuál es la URL oficial de cada página);
   - etiquetas Open Graph (la vista previa al compartir el enlace);
   - datos estructurados JSON-LD (le dicen a Google "esto es un restaurante");
   - sitemap.xml con las páginas públicas, y el panel fuera de Google.
   ========================================================================== */

import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";

// Dirección oficial: Cloudflare Pages. Ojo: Cloudflare quita el ".html"
// (carta.html redirige a /carta), así que la dirección oficial va sin él.
const SITIO = "https://las-brisas-del-g-ero.pages.dev/";
const CARTA = `${SITIO}carta`;

let fallas = 0;
function revisar(condicion, texto) {
  console.log(`${condicion ? "  ok " : "  MAL"}  ${texto}`);
  if (!condicion) fallas++;
}

const leer = (archivo) => readFileSync(new URL(`../${archivo}`, import.meta.url), "utf8");
const meta = (html, atributo, nombre) =>
  html.match(new RegExp(`<meta ${atributo}="${nombre}" content="([^"]*)"`))?.[1];
const canonica = (html) => html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
/** El día del último cambio de un archivo, según git. Vacío si no se puede saber. */
function ultimoCambio(archivo) {
  const git = (...orden) => execFileSync("git", orden, { cwd: new URL("..", import.meta.url), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  try {
    // Un cambio sin guardar cuenta como de hoy. "sv" (Suecia) escribe la fecha como 2026-12-25.
    if (git("status", "--porcelain", "--", archivo)) return new Date().toLocaleDateString("sv");
    // Sin un commit anterior, el historial está recortado (git clone --depth) y ese día no es el bueno.
    const [dia, anterior] = git("log", "-1", "--format=%cs %P", "--", archivo).split(" ");
    return anterior ? dia : "";
  } catch { return ""; } // la carpeta no tiene git: la bajaron como .zip
}

for (const [archivo, url] of [["index.html", SITIO], ["carta.html", CARTA]]) {
  console.log(`\n${archivo}`);
  const html = leer(archivo);
  revisar(canonica(html) === url, `canónica = ${url}`);
  revisar(meta(html, "property", "og:url") === url, "og:url igual a la canónica");
  revisar(Boolean(meta(html, "property", "og:title")), "og:title");
  revisar(Boolean(meta(html, "property", "og:description")), "og:description");
  revisar(meta(html, "property", "og:type") === "website", "og:type website");
  revisar(meta(html, "property", "og:locale") === "es_MX", "og:locale es_MX");
  const imagen = meta(html, "property", "og:image");
  revisar(imagen?.startsWith(SITIO), "og:image con dirección completa (WhatsApp no entiende rutas relativas)");
  const local = imagen?.replace(SITIO, "");
  revisar(Boolean(local) && existsSync(new URL(`../${local}`, import.meta.url)), `la imagen existe (${local})`);
  revisar(Boolean(meta(html, "property", "og:image:alt")), "la imagen tiene descripción");
  revisar(meta(html, "name", "twitter:card") === "summary_large_image", "vista previa grande");
}

console.log("\nDatos de restaurante (JSON-LD) en index.html");
{
  // Hay varios bloques (Restaurant y WebSite): buscamos el del restaurante
  const bloques = [...leer("index.html").matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  let datos = null;
  let validos = true;
  for (const [, texto] of bloques) {
    try {
      const json = JSON.parse(texto);
      if (json["@type"] === "Restaurant") datos = json;
    } catch { validos = false; }
  }
  revisar(bloques.length > 0 && validos, "el JSON-LD es JSON válido");
  revisar(datos?.["@context"] === "https://schema.org" && datos?.["@type"] === "Restaurant", "es un Restaurant de schema.org");
  revisar(datos?.name === "Las Brisas del Güero", "con el nombre");
  revisar(datos?.url === SITIO && datos?.menu === CARTA, "con la página y la carta");
  revisar(datos?.telephone === "+52 771 221 1301", "con el teléfono");
  revisar(JSON.stringify(datos?.openingHoursSpecification ?? "").includes('"opens":"09:00"') &&
          JSON.stringify(datos?.openingHoursSpecification ?? "").includes('"closes":"19:00"'), "con el horario 9:00 a 19:00");
  revisar(datos?.openingHoursSpecification?.[0]?.dayOfWeek?.length === 7, "todos los días");
  revisar(datos?.servesCuisine?.includes("Mariscos"), "cocina: mariscos");
  revisar(datos?.acceptedPaymentMethod !== undefined || datos?.paymentAccepted?.includes("Efectivo"), "formas de pago");
}

console.log("\nsitemap.xml y panel");
{
  const mapa = existsSync(new URL("../sitemap.xml", import.meta.url)) ? leer("sitemap.xml") : "";
  revisar(mapa.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), "sitemap.xml existe");
  revisar(mapa.includes(`<loc>${SITIO}</loc>`) && mapa.includes(`<loc>${CARTA}</loc>`), "lista inicio y carta");
  revisar(!mapa.includes("admin"), "NO lista el panel");

  // <lastmod> le avisa a Google que vuelva a leer una página. Solo le hace caso si la fecha es
  // cierta, así que la comparamos con el último cambio guardado en git.
  for (const [archivo, url] of [["index.html", SITIO], ["carta.html", CARTA]]) {
    const fecha = mapa.match(new RegExp(`<loc>${url}</loc>\\s*<lastmod>(\\d{4}-\\d{2}-\\d{2})</lastmod>`))?.[1];
    const cambio = ultimoCambio(archivo);
    revisar(fecha !== undefined && fecha >= cambio, `${archivo}: dice cuándo cambió (${fecha ?? "sin fecha"}; en git, ${cambio || "no se sabe"})`);
  }
  revisar(leer("admin.html").includes('<meta name="robots" content="noindex, nofollow">'), "el panel le pide a Google no mostrarlo");
  for (const archivo of ["index.html", "carta.html"]) {
    revisar(!/<meta name="robots" content="[^"]*noindex/.test(leer(archivo)), `${archivo} sí se deja mostrar`);
  }
}

console.log("\nrobots.txt y página 404");
{
  // Sin 404.html, Cloudflare manda el inicio (con código 200) para CUALQUIER
  // dirección, aunque no exista. Google lo toma como páginas repetidas.
  const hay404 = existsSync(new URL("../404.html", import.meta.url));
  const pagina404 = hay404 ? leer("404.html") : "";
  revisar(hay404, "existe 404.html");
  revisar(pagina404.includes('<html lang="es-MX">') && /<title>[^<]+<\/title>/.test(pagina404), "en español y con título");
  revisar(pagina404.includes('<meta name="robots" content="noindex">'), "Google no la muestra");
  revisar(pagina404.includes(`href="${SITIO}"`) && pagina404.includes(`href="${CARTA}"`), "lleva al inicio y a la carta");
  revisar(!/(href|src)="\.?\/?(css|js|assets)\//.test(pagina404), "no usa rutas relativas (puede abrirse desde cualquier carpeta)");

  const robots = existsSync(new URL("../robots.txt", import.meta.url)) ? leer("robots.txt") : "";
  revisar(robots.includes("User-agent: *"), "robots.txt existe");
  revisar(robots.includes(`Sitemap: ${SITIO}sitemap.xml`), "robots.txt dice dónde está el sitemap");
  revisar(!/Disallow: \/\s*$/m.test(robots), "robots.txt no bloquea toda la página");
}

console.log("\nVerificación de Google Search Console");
{
  // Google pide que este archivo exista y diga exactamente esto. Si se
  // borra o se cambia, Search Console deja de reconocer la página como tuya.
  const archivo = "googlec5fc23c96ec6cbb4.html";
  const hay = existsSync(new URL(`../${archivo}`, import.meta.url));
  revisar(hay && leer(archivo).trim() === `google-site-verification: ${archivo}`, `${archivo} con el texto exacto`);
}

console.log("\nNombre y logo en los resultados de Google");
{
  // Sin un WebSite con "name", Google usa el nombre del dueño de "pages.dev": Cloudflare.
  const NOMBRE = "Las Brisas del Güero";
  const html = leer("index.html");
  const bloques = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const sitios = bloques.filter((b) => b["@type"] === "WebSite");
  const [sitio] = sitios;
  revisar(sitios.length === 1 && sitio.name === NOMBRE && sitio.url === SITIO, "un solo WebSite, con el nombre del restaurante y la dirección oficial");
  // Google los prueba en orden si no está seguro del primero, y pide la dirección en minúsculas.
  revisar(sitio?.alternateName?.at(-1) === new URL(SITIO).hostname, `de último recurso, la dirección (${sitio?.alternateName?.at(-1)})`);
  // También mira el título y og:site_name: si dijeran otra cosa, dudaría del nombre.
  revisar(html.match(/<title>([^<]*)<\/title>/)?.[1].startsWith(NOMBRE), "el título del inicio empieza con el nombre");
  for (const archivo of ["index.html", "carta.html"]) revisar(meta(leer(archivo), "property", "og:site_name") === NOMBRE, `${archivo}: og:site_name dice lo mismo`);

  // Google solo usa un favicon CUADRADO y múltiplo de 48 px; si no, pone un globito.
  // Un PNG guarda su ancho y alto en los bytes 16 a 23 (el bloque "IHDR").
  const medida = (archivo) => {
    const b = readFileSync(new URL(`../${archivo}`, import.meta.url));
    return [b.readUInt32BE(16), b.readUInt32BE(20)];
  };
  for (const archivo of ["index.html", "carta.html"]) {
    const h = leer(archivo);
    const png = h.match(/<link rel="icon" href="([^"]+\.png)"/)?.[1];
    const [ancho, alto] = png ? medida(png) : [0, 0];
    revisar(ancho === alto && ancho % 48 === 0, `${archivo}: ícono cuadrado y múltiplo de 48 (${ancho}×${alto})`);
    revisar(h.includes('<link rel="icon" href="favicon.ico"'), `${archivo}: favicon.ico`);
  }
  revisar(existsSync(new URL("../favicon.ico", import.meta.url)), "favicon.ico existe en la raíz");
}

console.log(fallas ? `\n${fallas} revisión(es) fallaron.` : "\nTodo bien.");
process.exit(fallas ? 1 : 0);
