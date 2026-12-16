/* =============================================================
   carta-datos.js — ¿De dónde saca la carta sus datos?

   Uso (con el servidor local corriendo en el puerto 8765):
     python3 -m http.server 8765        (en otra terminal)
     node pruebas/carta-datos.js

   Casos:
     1. Normal: los datos vienen de Supabase.
     2. Supabase caído: se usa data/carta.json y la carta se ve igual.
     3. Supabase muy lento: a los pocos segundos se usa el respaldo,
        en vez de dejar al cliente esperando para siempre.
   ============================================================= */

const { chromium } = require("playwright");

const URL_CARTA = "http://localhost:8765/carta.html";
const SUPABASE = "**/*.supabase.co/**";

let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

// En el entorno de pruebas la salida a internet pasa por un proxy
const proxy = process.env.HTTPS_PROXY
  ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" }
  : undefined;

async function abrirCarta(navegador, prepararRutas) {
  const pagina = await navegador.newPage();
  const errores = [];
  pagina.on("pageerror", (e) => errores.push(e.message));
  if (prepararRutas) await prepararRutas(pagina);

  const inicio = Date.now();
  await pagina.goto(URL_CARTA);
  await pagina.waitForSelector("[data-carta][data-origen]", { timeout: 15000 });
  const segundos = (Date.now() - inicio) / 1000;

  const datos = await pagina.evaluate(() => ({
    origen: document.querySelector("[data-carta]").dataset.origen,
    platillos: document.querySelectorAll(".renglon").length,
    categorias: document.querySelectorAll(".categoria").length,
    notas: document.querySelectorAll(".categoria__nota").length,
    tamanosCocteles: [...document.querySelectorAll("#cocteles .categoria__tamanos span")].map((s) => s.textContent),
    resumen: document.querySelector("[data-resumen]").textContent,
  }));
  await pagina.close();
  return { ...datos, segundos, errores };
}

function revisarQueSeVeCompleta(d) {
  revisar(d.platillos === 150, `   150 platillos (hay ${d.platillos})`);
  revisar(d.categorias === 26, `   26 categorías (hay ${d.categorias})`);
  revisar(d.notas === 8, `   8 notas de categoría (hay ${d.notas})`);
  revisar(d.tamanosCocteles.join("/") === "Chico/Mediano/Grande", `   tamaños de cócteles: ${d.tamanosCocteles.join("/")}`);
  revisar(d.resumen.includes("150 platillos"), `   resumen: "${d.resumen}"`);
  revisar(d.errores.length === 0, `   sin errores de JavaScript ${d.errores.join(" | ")}`);
}

(async () => {
  const navegador = await chromium.launch({ proxy });

  console.log("1. Normal");
  const normal = await abrirCarta(navegador);
  revisar(normal.origen === "supabase", `   origen: ${normal.origen}`);
  revisarQueSeVeCompleta(normal);

  console.log("2. Supabase caído");
  const caido = await abrirCarta(navegador, (p) => p.route(SUPABASE, (r) => r.abort()));
  revisar(caido.origen === "respaldo", `   origen: ${caido.origen}`);
  revisarQueSeVeCompleta(caido);

  console.log("3. Supabase no responde");
  // La petición nunca recibe respuesta: simula un servidor colgado
  const lento = await abrirCarta(navegador, (p) => p.route(SUPABASE, () => {}));
  revisar(lento.origen === "respaldo", `   origen: ${lento.origen}`);
  revisar(lento.segundos < 8, `   usó el respaldo en ${lento.segundos.toFixed(1)} s (máximo 8)`);
  revisarQueSeVeCompleta(lento);

  await navegador.close();
  console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
