/* =============================================================
   admin-login.js — Prueba el inicio y cierre de sesión del panel

   Uso (con el servidor local en el puerto 8765):
     PRUEBA_ADMIN_CORREO=... PRUEBA_ADMIN_CLAVE=... \
     PRUEBA_SINPERMISO_CORREO=... PRUEBA_SINPERMISO_CLAVE=... \
     node pruebas/admin-login.js

   Las cuentas de prueba y sus contraseñas NO están en el repositorio:
   se pasan como variables de entorno al correr la prueba.
   ============================================================= */

const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = "http://localhost:8765";
const { PRUEBA_ADMIN_CORREO, PRUEBA_ADMIN_CLAVE, PRUEBA_SINPERMISO_CORREO, PRUEBA_SINPERMISO_CLAVE } = process.env;

if (!PRUEBA_ADMIN_CORREO || !PRUEBA_ADMIN_CLAVE || !PRUEBA_SINPERMISO_CORREO || !PRUEBA_SINPERMISO_CLAVE) {
  console.log("Faltan las variables de entorno de las cuentas de prueba (ver el inicio de este archivo).");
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

// Cuál de las vistas del panel está visible: cargando, login, sin-permiso o panel
const vistaVisible = (p) =>
  p.evaluate(() => document.querySelector("[data-vista]:not([hidden])")?.dataset.vista);

async function esperarVista(p, nombre) {
  await p.waitForSelector(`[data-vista="${nombre}"]:not([hidden])`, { timeout: 15000 });
}

async function entrar(p, correo, clave) {
  await p.fill("#correo", correo);
  await p.fill("#contrasena", clave);
  await p.click("[data-boton-entrar]");
}

(async () => {
  const raiz = path.join(__dirname, "..");

  console.log("1. La página no se anuncia");
  const html = fs.readFileSync(path.join(raiz, "admin.html"), "utf8");
  revisar(/<meta name="robots" content="noindex/.test(html), "   admin.html tiene noindex");
  const enlazada = ["index.html", "carta.html"].some((f) =>
    fs.readFileSync(path.join(raiz, f), "utf8").includes("admin.html"));
  revisar(!enlazada, "   ninguna página pública enlaza al panel");

  const navegador = await chromium.launch({ proxy });
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const p = await contexto.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));

  console.log("2. Contraseña equivocada");
  await p.goto(`${BASE}/admin.html`);
  await esperarVista(p, "login");
  await entrar(p, PRUEBA_ADMIN_CORREO, "esta-no-es-la-clave");
  // Mientras espera la respuesta, el botón se desactiva (evita doble envío)
  revisar(await p.isDisabled("[data-boton-entrar]"), "   el botón se desactiva mientras espera");
  await p.waitForFunction(() => document.querySelector("[data-mensaje-login]").textContent.trim() !== "");
  const mensaje = await p.textContent("[data-mensaje-login]");
  revisar(mensaje.includes("Correo o contraseña incorrectos"), `   mensaje: "${mensaje.trim()}"`);
  revisar((await vistaVisible(p)) === "login", "   sigue en el login");
  revisar(!(await p.isDisabled("[data-boton-entrar]")), "   el botón se vuelve a activar");

  console.log("3. Cuenta sin permiso");
  await entrar(p, PRUEBA_SINPERMISO_CORREO, PRUEBA_SINPERMISO_CLAVE);
  await esperarVista(p, "sin-permiso");
  const aviso = await p.textContent('[data-vista="sin-permiso"]');
  revisar(aviso.includes("no tiene permiso para editar la carta"), "   avisa que no tiene permiso");
  await p.click('[data-vista="sin-permiso"] [data-cerrar-sesion]');
  await esperarVista(p, "login");
  revisar(true, "   puede cerrar sesión y volver al login");

  console.log("4. Administrador");
  await entrar(p, PRUEBA_ADMIN_CORREO, PRUEBA_ADMIN_CLAVE);
  await esperarVista(p, "panel");
  revisar(true, "   entra al panel");
  const enfocado = await p.evaluate(() => document.activeElement?.closest("[data-vista]")?.dataset.vista);
  revisar(enfocado === "panel", "   el foco se mueve al panel (lector de pantalla)");
  await p.reload();
  await esperarVista(p, "panel");
  revisar(true, "   al recargar sigue con la sesión abierta");

  console.log("5. La sesión se cierra en otra pestaña");
  const otra = await contexto.newPage();
  await otra.goto(`${BASE}/admin.html`);
  await esperarVista(otra, "panel");
  await otra.click('[data-vista="panel"] [data-cerrar-sesion]');
  await esperarVista(otra, "login");
  await esperarVista(p, "login");
  const avisoSesion = await p.textContent("[data-mensaje-login]");
  revisar(avisoSesion.includes("Tu sesión se cerró"), `   la primera pestaña avisa: "${avisoSesion.trim()}"`);
  const mensajePropio = await otra.textContent("[data-mensaje-login]");
  revisar(mensajePropio.includes("Cerraste sesión"), `   la que cerró dice: "${mensajePropio.trim()}"`);

  console.log("6. Detalles del diseño");
  revisar(!(await p.isVisible(".encabezado")), "   en el login no se ve el encabezado del sitio");
  await p.click("[data-mostrar-contrasena]");
  revisar((await p.getAttribute("#contrasena", "type")) === "text", "   el ojo muestra la contraseña");
  revisar((await p.getAttribute("[data-mostrar-contrasena]", "aria-pressed")) === "true", "   el ojo avisa que está presionado");
  await p.click("[data-mostrar-contrasena]");
  revisar((await p.getAttribute("#contrasena", "type")) === "password", "   y la vuelve a ocultar");
  await p.click("[data-olvide]");
  revisar(await p.isVisible("#ayuda-contrasena"), "   «¿Olvidaste tu contraseña?» abre la ayuda");

  console.log("7. Sin «Recordarme»");
  await p.uncheck("[data-recordarme]");
  await entrar(p, PRUEBA_ADMIN_CORREO, PRUEBA_ADMIN_CLAVE);
  await esperarVista(p, "panel");
  revisar(await p.isVisible(".encabezado"), "   en el panel sí se ve el encabezado");
  const dondeQuedo = await p.evaluate(() => ({
    local: Object.keys(localStorage).some((k) => k.endsWith("-auth-token")),
    sesion: Object.keys(sessionStorage).some((k) => k.endsWith("-auth-token")),
  }));
  revisar(!dondeQuedo.local && dondeQuedo.sesion, "   la sesión se guarda solo en esta pestaña (sessionStorage)");
  const nueva = await contexto.newPage();
  await nueva.goto(`${BASE}/admin.html`);
  await esperarVista(nueva, "login");
  revisar(true, "   una pestaña nueva pide iniciar sesión");
  await nueva.close();
  await p.click('[data-vista="panel"] [data-cerrar-sesion]');
  await esperarVista(p, "login");
  revisar(!(await p.isChecked("[data-recordarme]")), "   la casilla recuerda que la desmarcaste");
  await p.check("[data-recordarme]");

  revisar(errores.length === 0, `sin errores de JavaScript ${errores.join(" | ")}`);
  await navegador.close();
  console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
  process.exit(fallas ? 1 : 0);
})();
