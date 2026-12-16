/* =============================================================
   admin-platillos.js — Prueba agregar, editar y borrar platillos

   Uso (con el servidor local en el puerto 8765):
     PRUEBA_ADMIN_CORREO=... PRUEBA_ADMIN_CLAVE=... node pruebas/admin-platillos.js

   Crea platillos de prueba llamados «Prueba Claude…» y al final los
   borra. Si algo falla a la mitad, la limpieza del final los borra igual.
   ============================================================= */

const { chromium } = require("playwright");

const BASE = "http://localhost:8765";
const { PRUEBA_ADMIN_CORREO, PRUEBA_ADMIN_CLAVE } = process.env;
const NOMBRE = "Prueba Claude";

if (!PRUEBA_ADMIN_CORREO || !PRUEBA_ADMIN_CLAVE) {
  console.log("Faltan PRUEBA_ADMIN_CORREO y PRUEBA_ADMIN_CLAVE (ver el inicio de este archivo).");
  process.exit(1);
}

let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

const proxy = process.env.HTTPS_PROXY
  ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" }
  : undefined;

const FORMULARIO = "[data-dialogo-platillo]";
const CONFIRMAR = "[data-dialogo-borrar]";
const visibles = ".editor-categoria:not([hidden])";

// Lo que ve un cliente en carta.html: nombres de la primera categoría y total
async function verCarta(contexto) {
  const carta = await contexto.newPage();
  await carta.goto(`${BASE}/carta.html`);
  await carta.waitForSelector(".renglon");
  const datos = await carta.evaluate(() => ({
    primera: [...document.querySelectorAll(".categoria")[0].querySelectorAll(".renglon__nombre")].map((e) => e.textContent),
    textos: [...document.querySelectorAll(".renglon__nombre")].map((e) => e.textContent),
    total: document.querySelectorAll(".renglon").length,
  }));
  await carta.close();
  return datos;
}

async function esperarCerrado(p, selector) {
  await p.waitForFunction((s) => !document.querySelector(s).open, selector, { timeout: 15000 });
}

(async () => {
  const navegador = await chromium.launch({ proxy });
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const p = await contexto.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));
  let altas = 0;
  p.on("request", (r) => {
    if (r.method() === "POST" && r.url().includes("/rest/v1/platillos")) altas++;
  });

  await p.goto(`${BASE}/admin.html`);
  await p.fill("#correo", PRUEBA_ADMIN_CORREO);
  await p.fill("#contrasena", PRUEBA_ADMIN_CLAVE);
  await p.click("[data-boton-entrar]");
  await p.waitForSelector("[data-precio]", { timeout: 15000 });

  try {
    console.log("1. Agregar: el nombre es obligatorio");
    const primeraCategoria = p.locator(visibles).first();
    await primeraCategoria.locator("[data-agregar]").click();
    await p.waitForSelector(`${FORMULARIO}[open]`);
    revisar(true, "   se abre el formulario");
    revisar(await p.evaluate(() => document.activeElement?.id === "platillo-nombre"), "   el foco va al campo del nombre");
    await p.fill("#platillo-nombre", "   ");
    await p.fill(`${FORMULARIO} [data-precio-nuevo] >> nth=0`, "99");
    await p.click(`${FORMULARIO} [data-guardar-platillo]`);
    const aviso = await p.textContent(`${FORMULARIO} [data-mensaje-dialogo]`);
    revisar(/nombre/i.test(aviso), `   avisa: "${aviso.trim()}"`);
    revisar(altas === 0, "   no se mandó nada");
    revisar(await p.evaluate((s) => document.querySelector(s).open, FORMULARIO), "   el formulario sigue abierto");

    console.log("2. Agregar un platillo");
    await p.fill("#platillo-nombre", NOMBRE);
    await p.fill("#platillo-detalle", "Solo es una prueba");
    await p.click(`${FORMULARIO} [data-guardar-platillo]`);
    await esperarCerrado(p, FORMULARIO);
    const ultimo = await primeraCategoria.locator(".editor__nombre").last().textContent();
    revisar(ultimo === NOMBRE, `   aparece al final de la categoría en el panel («${ultimo}»)`);
    let carta = await verCarta(contexto);
    revisar(carta.primera.at(-1) === NOMBRE, "   y al final de la categoría en carta.html");
    revisar(carta.total === 151, `   la carta tiene 151 platillos (${carta.total})`);

    console.log("3. Categoría con tamaños");
    await p.evaluate(() => {
      const fila = [...document.querySelectorAll("[data-platillo]")].find((f) => f.querySelectorAll("[data-precio]").length > 1);
      document.querySelector(`[data-panel-filtros] [data-grupo="${fila.closest(".editor-categoria").dataset.grupo}"]`).click();
    });
    const conTamanos = p.locator(visibles).filter({ has: p.locator(".editor__precio + .editor__precio") }).first();
    await conTamanos.locator("[data-agregar]").click();
    await p.waitForSelector(`${FORMULARIO}[open]`);
    const campos = await p.locator(`${FORMULARIO} [data-precio-nuevo]`).count();
    revisar(campos > 1, `   el formulario pide un precio por tamaño (${campos})`);
    await p.fill("#platillo-nombre", `${NOMBRE} tamaños`);
    await p.fill(`${FORMULARIO} [data-precio-nuevo] >> nth=1`, "120");
    altas = 0;
    await p.click(`${FORMULARIO} [data-guardar-platillo]`);
    const avisoTamanos = await p.textContent(`${FORMULARIO} [data-mensaje-dialogo]`);
    revisar(altas === 0 && /primero/.test(avisoTamanos), `   solo el segundo: rechazado ("${avisoTamanos.trim()}")`);
    await p.fill(`${FORMULARIO} [data-precio-nuevo] >> nth=1`, "");
    await p.fill(`${FORMULARIO} [data-precio-nuevo] >> nth=0`, "110");
    await p.click(`${FORMULARIO} [data-guardar-platillo]`);
    await esperarCerrado(p, FORMULARIO);
    revisar(true, "   solo el primero: se acepta");

    console.log("4. Cancelar no guarda nada");
    await conTamanos.locator("[data-agregar]").click();
    await p.fill("#platillo-nombre", "No debe guardarse");
    altas = 0;
    await p.keyboard.press("Escape");
    await esperarCerrado(p, FORMULARIO);
    revisar(altas === 0, "   Escape cierra sin guardar");
    await conTamanos.locator("[data-agregar]").click();
    revisar((await p.inputValue("#platillo-nombre")) === "", "   al volver a abrir, el formulario está vacío");
    await p.click(`${FORMULARIO} [data-cancelar]`);
    await esperarCerrado(p, FORMULARIO);

    console.log("5. Editar el nombre");
    await p.click('[data-panel-filtros] .filtro >> nth=0');
    const fila = p.locator(`[data-platillo]:has(.editor__nombre:text-is("${NOMBRE}"))`);
    await fila.locator("[data-editar]").click();
    await p.waitForSelector(`${FORMULARIO}[open]`);
    revisar((await p.inputValue("#platillo-nombre")) === NOMBRE, "   el formulario trae el nombre actual");
    revisar((await p.locator(`${FORMULARIO} [data-precio-nuevo]`).count()) === 0, "   al editar no pide precios (esos se cambian en la lista)");
    await p.fill("#platillo-nombre", `${NOMBRE} editado`);
    await p.click(`${FORMULARIO} [data-guardar-platillo]`);
    await esperarCerrado(p, FORMULARIO);
    const editado = p.locator(`[data-platillo]:has(.editor__nombre:text-is("${NOMBRE} editado"))`);
    revisar(await editado.count() === 1, "   el panel muestra el nombre nuevo");
    carta = await verCarta(contexto);
    revisar(carta.textos.includes(`${NOMBRE} editado`), "   carta.html también");

    console.log("6. Borrar pide confirmación");
    await editado.locator("[data-borrar]").click();
    await p.waitForSelector(`${CONFIRMAR}[open]`);
    const pregunta = await p.textContent(CONFIRMAR);
    revisar(pregunta.includes(`${NOMBRE} editado`), "   la pregunta dice el nombre del platillo");
    revisar(await p.evaluate(() => document.activeElement?.hasAttribute("data-cancelar")), "   el foco empieza en «Cancelar» (lo más seguro)");
    await p.click(`${CONFIRMAR} [data-cancelar]`);
    await esperarCerrado(p, CONFIRMAR);
    revisar(await editado.count() === 1, "   al cancelar, sigue ahí");
    await editado.locator("[data-borrar]").click();
    await p.click(`${CONFIRMAR} [data-confirmar-borrado]`);
    await esperarCerrado(p, CONFIRMAR);
    await p.waitForFunction(() => ![...document.querySelectorAll(".editor__nombre")].some((e) => e.textContent.startsWith("Prueba Claude editado")));
    revisar(true, "   al confirmar, desaparece del panel");
    const anuncio = await p.textContent("[data-panel-anuncio]");
    revisar(/borr/i.test(anuncio), `   se anuncia: "${anuncio.trim()}"`);
  } finally {
    // Limpieza: borra cualquier «Prueba Claude…» que haya quedado
    const restantes = await p.evaluate(async () => {
      const { cliente } = await import("/js/supabase-cliente.js");
      const { data } = await cliente.from("platillos").delete().like("nombre", "Prueba Claude%").select("id");
      return data?.length ?? -1;
    });
    if (restantes) console.log(`   (limpieza: se borraron ${restantes} platillos de prueba que quedaban)`);
  }

  const final = await verCarta(contexto);
  revisar(final.total === 150, `al final la carta vuelve a tener 150 platillos (${final.total})`);
  revisar(errores.length === 0, `sin errores de JavaScript ${errores.join(" | ")}`);
  await navegador.close();
  console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
