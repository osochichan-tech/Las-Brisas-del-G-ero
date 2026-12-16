/* =============================================================
   admin-precios.js — Prueba la edición de precios en el panel

   Uso (con el servidor local en el puerto 8765):
     PRUEBA_ADMIN_CORREO=... PRUEBA_ADMIN_CLAVE=... node pruebas/admin-precios.js

   Cambia de verdad un precio en Supabase y al final lo regresa a su
   valor original (aunque una revisión falle).
   ============================================================= */

const { chromium } = require("playwright");

const BASE = "http://localhost:8765";
const { PRUEBA_ADMIN_CORREO, PRUEBA_ADMIN_CLAVE } = process.env;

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

// El primer platillo de la primera categoría (en el panel y en la carta)
const PLATILLO = "[data-platillo]";
const PRECIO = `${PLATILLO} [data-precio]`;
const GUARDAR = `${PLATILLO} [data-guardar]`;
const ESTADO = `${PLATILLO} [data-estado]`;

async function guardarYEsperar(p) {
  await p.click(GUARDAR);
  await p.waitForFunction(
    (sel) => document.querySelector(sel).textContent.trim() !== "",
    ESTADO, { timeout: 15000 });
  return (await p.textContent(ESTADO)).trim();
}

(async () => {
  const navegador = await chromium.launch({ proxy });
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const p = await contexto.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));

  // Contamos las peticiones que CAMBIAN platillos (PATCH = actualizar)
  let cambiosEnviados = 0;
  p.on("request", (r) => {
    if (r.method() === "PATCH" && r.url().includes("/rest/v1/platillos")) cambiosEnviados++;
  });

  console.log("1. validarPrecios");
  await p.goto(`${BASE}/admin.html`);
  const casos = await p.evaluate(async () => {
    const { validarPrecios } = await import("/js/precios.js");
    return {
      bien: validarPrecios(["85"]),
      espacios: validarPrecios([" 85 "]),
      centavos: validarPrecios(["85.50"]),
      signo: validarPrecios(["$85"]),
      vacio: validarPrecios([""]),
      cero: validarPrecios(["0"]),
      tamanosCompletos: validarPrecios(["105", "135"]),
      soloPrimero: validarPrecios(["105", ""]),
      soloSegundo: validarPrecios(["", "135"]),
    };
  });
  revisar(casos.bien.ok && casos.bien.precios[0] === 85, '   "85" → [85]');
  revisar(casos.espacios.ok && casos.espacios.precios[0] === 85, '   " 85 " → [85] (ignora espacios)');
  for (const nombre of ["centavos", "signo", "vacio", "cero"]) {
    const caso = casos[nombre];
    revisar(!caso.ok && caso.mensaje, `   ${nombre}: rechazado → "${caso.mensaje}"`);
  }
  revisar(casos.tamanosCompletos.ok && casos.tamanosCompletos.precios.join() === "105,135", "   dos tamaños llenos → [105, 135]");
  revisar(casos.soloPrimero.ok && casos.soloPrimero.precios.join() === "105", "   solo el primero → [105]");
  revisar(!casos.soloSegundo.ok, `   solo el segundo: rechazado → "${casos.soloSegundo.mensaje}"`);

  console.log("2. El panel muestra la carta para editar");
  await p.fill("#correo", PRUEBA_ADMIN_CORREO);
  await p.fill("#contrasena", PRUEBA_ADMIN_CLAVE);
  await p.click("[data-boton-entrar]");
  await p.waitForSelector(PRECIO, { timeout: 15000 });
  const filtros = await p.$$eval("[data-panel-filtros] .filtro", (b) => b.map((x) => x.textContent));
  revisar(filtros.length === 13, `   13 filtros (${filtros.length})`);
  const visibles = await p.$$eval(PLATILLO, (els) => els.filter((e) => e.offsetParent).length);
  revisar(visibles > 0 && visibles < 150, `   se ve solo un grupo a la vez (${visibles} platillos)`);
  await p.click('[data-panel-filtros] .filtro >> nth=1');
  const primeroDelGrupo2 = await p.$eval(`${PLATILLO}:not([hidden]), section:not([hidden]) ${PLATILLO}`, (e) => e.textContent);
  revisar(primeroDelGrupo2.length > 0, "   el filtro cambia de grupo");
  await p.click('[data-panel-filtros] .filtro >> nth=0');

  const original = await p.inputValue(PRECIO);
  const nuevo = String(Number(original) + 1);
  console.log(`   (precio de prueba: ${original} → ${nuevo})`);

  try {
    console.log("3. Un precio inválido no se manda");
    await p.fill(PRECIO, "85.50");
    const antes = cambiosEnviados;
    const aviso = await guardarYEsperar(p);
    revisar(cambiosEnviados === antes, "   no se envió nada a la base de datos");
    revisar(/centavos/i.test(aviso), `   avisa: "${aviso}"`);
    revisar((await p.getAttribute(PRECIO, "aria-invalid")) === "true", "   el campo se marca como inválido");

    console.log("4. Guardar un precio");
    await p.fill(PRECIO, nuevo);
    cambiosEnviados = 0;
    // Doble clic: debe mandarse UNA sola petición
    await p.dblclick(GUARDAR);
    await p.waitForFunction((sel) => /Guardado/.test(document.querySelector(sel).textContent), ESTADO, { timeout: 15000 });
    revisar(true, '   dice "Guardado ✓"');
    revisar(cambiosEnviados === 1, `   el doble clic mandó una sola petición (${cambiosEnviados})`);
    revisar((await p.getAttribute(PRECIO, "aria-invalid")) !== "true", "   el campo ya no está marcado como inválido");

    const carta = await contexto.newPage();
    await carta.goto(`${BASE}/carta.html`);
    await carta.waitForSelector(".renglon__precio");
    const enCarta = await carta.textContent(".categoria .renglon .renglon__precio");
    revisar(enCarta.includes(`$${nuevo}`), `   carta.html ya muestra el precio nuevo (${enCarta.trim()})`);
    await carta.close();

    console.log("5. Sin internet");
    await contexto.setOffline(true);
    await p.fill(PRECIO, original);
    const avisoSinRed = await guardarYEsperar(p);
    revisar(/internet/i.test(avisoSinRed), `   avisa: "${avisoSinRed}"`);
    revisar((await p.inputValue(PRECIO)) === original, "   el valor escrito se queda en el campo");
    await contexto.setOffline(false);
  } finally {
    // Pase lo que pase, regresamos el precio original
    await contexto.setOffline(false);
    await p.fill(PRECIO, original);
    await p.click(GUARDAR);
    await p.waitForFunction((sel) => /Guardado/.test(document.querySelector(sel).textContent), ESTADO, { timeout: 15000 })
      .then(() => console.log(`   (precio regresado a ${original})`))
      .catch(() => { console.log("✗ NO se pudo regresar el precio original"); fallas++; });
  }

  revisar(errores.length === 0, `sin errores de JavaScript ${errores.join(" | ")}`);
  await navegador.close();
  console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
