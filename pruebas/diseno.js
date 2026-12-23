/* =============================================================
   diseno.js — Que la página NO parezca "hecha con IA"

   Uso (con el servidor local corriendo en el puerto 8765):
     node pruebas/diseno.js

   Revisa, con el navegador, las 10 señales del video "10 señales de que
   una web está hecha con IA", y que el estilo venga de la carta impresa
   del restaurante (madera, cintas azules, letras con patitas).
   Lo bonito se juzga con capturas; aquí solo medimos lo que se puede medir.
   ============================================================= */

const { chromium } = require("playwright");

const BASE = "http://localhost:8765/";
// El panel (admin.html) solo se revisa en lo general: no tiene secciones con cinta
const PAGINAS = ["index.html", "carta.html", "admin.html"];

let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

const proxy = process.env.HTTPS_PROXY
  ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" }
  : undefined;

/* Corre dentro de la página: junta todo lo que hay que medir en un objeto */
function medir() {
  const visibles = [...document.querySelectorAll("body *")].filter((e) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  const estilo = (e, pseudo) => getComputedStyle(e, pseudo);
  const nombre = (e) => e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : "");

  // 1. Degradados (también en ::before y ::after, donde suelen esconderse)
  const degradados = [];
  for (const e of visibles) {
    for (const pseudo of [null, "::before", "::after"]) {
      if (/gradient/.test(estilo(e, pseudo).backgroundImage)) degradados.push(nombre(e) + (pseudo || ""));
    }
  }

  // 2. Neón: brillos de colores (sombras de color con mucho desenfoque) y adornos "de luz"
  const neon = [];
  const adornosLuz = document.querySelectorAll(".corrientes, .rayos, .burbujas, .foco-portada, .cierre__brillo, .servir__brillo, .buffet__remolino");
  for (const e of adornosLuz) neon.push(nombre(e));
  // Una sombra "de neón": de un color con saturación (no gris ni negro) y
  // desenfocada 10px o más. El navegador la escribe así:
  //   "rgba(240, 113, 75, 0.3) 0px 10px 30px 0px"  (color, x, y, desenfoque, ...)
  // Por eso cada sombra se separa (en las comas que NO están dentro de
  // paréntesis) y el desenfoque es el TERCER número.
  const esNeon = (sombra) => {
    const color = sombra.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/);
    if (!color) return false;
    const [r, g, b] = [+color[1], +color[2], +color[3]];
    const alfa = color[4] === undefined ? 1 : +color[4];
    const numeros = [...sombra.replace(color[0], "").matchAll(/(-?[\d.]+)px/g)].map((m) => +m[1]);
    const desenfoque = numeros[2] ?? 0;
    return Math.max(r, g, b) - Math.min(r, g, b) > 60 && alfa > 0.1 && desenfoque >= 10;
  };
  const separar = (valor) => (valor && valor !== "none" ? valor.split(/,(?![^(]*\))/) : []);
  for (const e of visibles) {
    const s = estilo(e);
    const sombras = [...separar(s.boxShadow), ...separar(s.textShadow), ...(s.filter.match(/drop-shadow\([^)]*\)[^)]*\)/g) || [])];
    if (sombras.some(esNeon)) neon.push(nombre(e));
  }

  // 3. Crema + terracota: secciones con fondo crema
  const crema = visibles
    .filter((e) => ["SECTION", "MAIN", "BODY", "DIV"].includes(e.tagName))
    .filter((e) => /rgb\((24[0-9]|25[0-5]), (23[0-9]|24[0-9]), (2[0-2][0-9])\)/.test(estilo(e).backgroundColor))
    .map(nombre);

  // 4. Una palabra de otra letra (cursiva o de pincel) dentro de un título
  const palabraAcento = [];
  for (const h of document.querySelectorAll("h1, h2, h3")) {
    const letraTitulo = estilo(h).fontFamily;
    for (const hijo of h.querySelectorAll("*")) {
      const s = estilo(hijo);
      if (hijo.textContent.trim() && (s.fontFamily !== letraTitulo || s.fontStyle === "italic")) palabraAcento.push(nombre(hijo));
    }
  }

  // 5. Cabecera XL y dos botones
  const h1 = document.querySelector("h1");
  const tamH1 = parseFloat(estilo(h1).fontSize);
  const portada = h1.closest("section, header");
  const botonesPortada = portada ? portada.querySelectorAll(".boton").length : 0;

  // 6 y 7. Pastilla sobre el título y rótulos técnicos: textos chiquitos,
  // en MAYÚSCULAS y con letras separadas (salvo las cintas, que copian la carta)
  const rotulos = visibles
    .filter((e) => e.childElementCount === 0 && e.textContent.trim())
    .filter((e) => !e.closest(".cinta-titulo, .cinta, [aria-hidden='true']"))
    .filter((e) => {
      const s = estilo(e);
      return s.textTransform === "uppercase" && parseFloat(s.fontSize) < 16;
    })
    .map((e) => `${nombre(e)} "${e.textContent.trim().slice(0, 24)}"`);
  const etiquetas = document.querySelectorAll(".etiqueta, .etiquetas-portada").length;

  // 8. Letras de "plantilla": Inter o Geist
  const letras = new Set(visibles.map((e) => estilo(e).fontFamily.split(",")[0].replace(/"/g, "").trim()));
  const letrasPlantilla = [...letras].filter((l) => /^(Inter|Geist)/i.test(l));

  // 10. Tarjetas anidadas: una caja con fondo y esquinas redondas dentro de otra igual
  const esCaja = (e) => {
    const s = estilo(e);
    const fondo = s.backgroundColor;
    const tieneFondo = fondo !== "rgba(0, 0, 0, 0)" && fondo !== "transparent";
    return tieneFondo && parseFloat(s.borderTopLeftRadius) > 0 && !["A", "BUTTON", "IMG", "INPUT", "SELECT", "TEXTAREA", "LABEL"].includes(e.tagName);
  };
  const anidadas = [];
  for (const e of visibles.filter((e) => e.closest("main") && esCaja(e))) {
    let papa = e.parentElement;
    while (papa && papa.tagName !== "MAIN") {
      if (esCaja(papa)) { anidadas.push(`${nombre(e)} dentro de ${nombre(papa)}`); break; }
      papa = papa.parentElement;
    }
  }

  // Identidad de la carta impresa. El título de la torre no cuenta: no encabeza
  // una sección, es parte de la escena (cada renglón cae como un piso)
  const titulosSeccion = [...document.querySelectorAll("main section:not([data-torre]) h2")];
  const enCinta = titulosSeccion.filter((h) => h.classList.contains("cinta-titulo")).length;
  const fondoBody = estilo(document.body).backgroundImage;

  // Lo que el navegador pone solo si nadie lo cambia. Se revisan todos los botones, no
  // solo los visibles: los de una ventana cerrada también cuentan.
  const bordesDeFabrica = [...document.querySelectorAll("button")]
    .filter((e) => estilo(e).borderTopStyle === "outset").map(nombre);
  const barra = estilo(document.documentElement).scrollbarColor;

  return {
    degradados, neon, crema, palabraAcento, tamH1, botonesPortada,
    rotulos, etiquetas, letrasPlantilla, letras: [...letras], anidadas,
    titulosSeccion: titulosSeccion.length, enCinta, fondoBody, bordesDeFabrica, barra,
  };
}

/* 9. Tres tarjetas iguales: en reseñas, la primera manda y las demás no son copias */
function medirResenas() {
  const resenas = [...document.querySelectorAll(".resena")];
  if (resenas.length < 2) return { cuantas: resenas.length, iguales: false };
  const medida = (e) => {
    const r = e.getBoundingClientRect();
    const s = getComputedStyle(e.querySelector("blockquote"));
    return `${Math.round(r.width)}x${s.fontSize}`;
  };
  const medidas = resenas.map(medida);
  return { cuantas: resenas.length, iguales: new Set(medidas).size === 1, medidas };
}

const lista = (arr) => (arr.length ? arr.slice(0, 6).join(", ") + (arr.length > 6 ? ` … (+${arr.length - 6})` : "") : "ninguno");

(async () => {
  const navegador = await chromium.launch({ proxy });

  for (const [ancho, alto, cual] of [[1280, 800, "computadora"], [390, 844, "celular"]]) {
    for (const pagina of PAGINAS) {
      const ctx = await navegador.newContext({ viewport: { width: ancho, height: alto }, reducedMotion: "reduce" });
      const p = await ctx.newPage();
      await p.route("**/*.supabase.co/**", (r) => r.abort());   // sin red: la carta usa su respaldo
      await p.goto(BASE + pagina);
      await p.waitForLoadState("networkidle");
      await p.evaluate(() => document.fonts.ready);
      // baja hasta el fondo para que todo lo que aparece al bajar ya esté visible
      await p.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); }
      });
      await p.waitForTimeout(500);
      const m = await p.evaluate(medir);

      console.log(`\n${pagina} en ${cual} (${ancho}px)`);
      revisar(m.degradados.length === 0, `   01 sin degradados (${lista(m.degradados)})`);
      revisar(m.neon.length === 0, `   02 sin neón ni brillos de colores (${lista(m.neon)})`);
      revisar(m.crema.length === 0, `   03 sin fondos crema (${lista(m.crema)})`);
      revisar(m.palabraAcento.length === 0, `   04 ninguna palabra "acentuada" en los títulos (${lista(m.palabraAcento)})`);
      if (pagina === "index.html") {
        revisar(m.tamH1 <= 48, `   05 el título principal no es gigante (${m.tamH1}px, máximo 48)`);
        revisar(m.botonesPortada === 1, `   05 la portada tiene un solo botón (${m.botonesPortada})`);
        if (ancho === 1280) {
          const r = await p.evaluate(medirResenas);
          revisar(r.cuantas >= 2 && !r.iguales, `   09 las reseñas no son tarjetas iguales (${(r.medidas || []).join(" / ")})`);
        }
      }
      revisar(m.etiquetas === 0, `   06 sin etiquetas encima de los títulos (${m.etiquetas})`);
      revisar(m.rotulos.length === 0, `   07 sin rótulos chiquitos en mayúsculas (${lista(m.rotulos)})`);
      revisar(m.letrasPlantilla.length === 0, `   08 sin Inter ni Geist (letras: ${m.letras.join(", ")})`);
      revisar(m.anidadas.length === 0, `   10 sin tarjetas dentro de tarjetas (${lista(m.anidadas)})`);
      if (pagina !== "admin.html") {
        revisar(m.titulosSeccion > 0 && m.enCinta === m.titulosSeccion, `   los títulos de sección van en cinta azul, como en la carta (${m.enCinta} de ${m.titulosSeccion})`);
      }
      revisar(/madera\.webp/.test(m.fondoBody), "   el fondo son las tablas de madera");
      revisar(m.bordesDeFabrica.length === 0, `   ningún botón trae el borde gris del navegador (${lista(m.bordesDeFabrica)})`);
      revisar(m.barra !== "auto", `   la barra de desplazamiento combina: en Windows siempre se ve (${m.barra})`);
      await ctx.close();
    }
  }

  await navegador.close();
  console.log(fallas ? `\n${fallas} cosa(s) por corregir` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
