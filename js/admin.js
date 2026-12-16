/* ==========================================================================
   admin.js — Panel de la carta: inicio y cierre de sesión
   --------------------------------------------------------------------------
   La página tiene cuatro vistas (ver admin.html):
     cargando → login → sin-permiso | panel

   ¿Quién decide si alguien puede editar?
   NO este archivo. Este JavaScript solo decide qué pantalla mostrar.
   Aunque alguien lo modificara para ver el panel, la base de datos
   rechazaría sus cambios: las reglas (RLS) viven en el servidor.
   ========================================================================== */

// Librería oficial de Supabase, con versión FIJA: si saliera una versión
// nueva con cambios, el panel no se rompería solo.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm";
import { SUPABASE_URL, SUPABASE_CLAVE_PUBLICA } from "./supabase-config.js";

/* ---------- "Recordarme" ----------
   Supabase guarda la sesión donde le digamos. Le damos un "almacén" que
   elige entre dos lugares del navegador:
     · localStorage   → dura aunque cierres el navegador (Recordarme ✓)
     · sessionStorage → se borra al cerrar la pestaña  (computadora compartida)
   La elección se guarda para que, al renovar la sesión, siga en el mismo lugar. */
const CLAVE_RECORDARME = "brisas-recordarme";
const quiereRecordar = () => localStorage.getItem(CLAVE_RECORDARME) !== "no";

const almacenSesion = {
  getItem: (clave) => localStorage.getItem(clave) ?? sessionStorage.getItem(clave),
  setItem: (clave, valor) => {
    const [usar, limpiar] = quiereRecordar() ? [localStorage, sessionStorage] : [sessionStorage, localStorage];
    usar.setItem(clave, valor);
    limpiar.removeItem(clave);
  },
  removeItem: (clave) => {
    localStorage.removeItem(clave);
    sessionStorage.removeItem(clave);
  },
};

export const cliente = createClient(SUPABASE_URL, SUPABASE_CLAVE_PUBLICA, {
  auth: { storage: almacenSesion },
});

const vistas = document.querySelectorAll("[data-vista]");
const formulario = document.querySelector("[data-formulario-login]");
const campoCorreo = document.querySelector("#correo");
const campoContrasena = document.querySelector("#contrasena");
const casillaRecordarme = document.querySelector("[data-recordarme]");
const botonEntrar = document.querySelector("[data-boton-entrar]");
const textoEntrar = document.querySelector("[data-texto-entrar]");
const botonMostrar = document.querySelector("[data-mostrar-contrasena]");
const botonOlvide = document.querySelector("[data-olvide]");
const ayudaContrasena = document.querySelector("#ayuda-contrasena");
const mensajeLogin = document.querySelector("[data-mensaje-login]");
const correoSesion = document.querySelector("[data-correo-sesion]");

casillaRecordarme.checked = quiereRecordar();

let vistaActual = "cargando";
let cerrandoSesionAqui = false;   // ¿el cierre de sesión lo pidió esta pestaña?


/* ---------- Vistas ---------- */

// moverFoco: después de una acción (entrar, salir), llevamos el foco al
// título de la vista nueva para que el lector de pantalla la anuncie.
// Al abrir la página no lo hacemos: sería un salto inesperado.
function mostrarVista(nombre, { moverFoco = true } = {}) {
  for (const vista of vistas) vista.hidden = vista.dataset.vista !== nombre;
  document.body.dataset.vistaActual = nombre;  // el CSS esconde el encabezado en el login
  vistaActual = nombre;
  if (moverFoco) document.querySelector(`[data-vista="${nombre}"] [data-titulo-vista]`)?.focus();
}

function mostrarMensaje(texto, tipo = "error") {
  mensajeLogin.textContent = texto;
  mensajeLogin.classList.toggle("formulario__mensaje--info", tipo === "info");
}

export function mostrarPanel(usuario) {
  correoSesion.textContent = usuario.email;
  mostrarVista("panel", { moverFoco: vistaActual !== "cargando" });
}


/* ---------- ¿Es administrador? ----------
   Leemos la tabla "administradores". Su regla solo deja ver TU propia
   fila: si regresa una fila, eres admin; si regresa vacío, no lo eres. */
async function revisarPermiso(usuario) {
  const { data, error } = await cliente
    .from("administradores")
    .select("user_id")
    .eq("user_id", usuario.id)
    .maybeSingle();          // una fila o null, sin marcar error si no hay

  if (error) {
    mostrarVista("login");
    mostrarMensaje("No pudimos revisar tu cuenta. Revisa tu internet y recarga la página.");
    return;
  }

  if (data) mostrarPanel(usuario);
  else mostrarVista("sin-permiso", { moverFoco: vistaActual !== "cargando" });
}


/* ---------- Iniciar sesión ---------- */

export async function iniciarSesion(correo, contrasena) {
  const { error } = await cliente.auth.signInWithPassword({ email: correo, password: contrasena });
  if (!error) return { ok: true };
  return { ok: false, mensaje: traducirError(error) };
}

// Los errores de Supabase vienen en inglés y con detalles técnicos;
// al dueño le damos una frase clara de qué pasó y qué hacer.
function traducirError(error) {
  if (error.code === "invalid_credentials") return "Correo o contraseña incorrectos.";
  if (error.status === 429) return "Demasiados intentos. Espera un minuto e intenta de nuevo.";
  if (!navigator.onLine || error.name === "AuthRetryableFetchError") {
    return "No hay conexión. Revisa tu internet e intenta de nuevo.";
  }
  console.error(error);
  return "No se pudo iniciar sesión. Intenta de nuevo.";
}

formulario.addEventListener("submit", async (evento) => {
  evento.preventDefault();             // que el formulario no recargue la página
  if (botonEntrar.disabled) return;    // ya hay un intento en camino

  mostrarMensaje("");
  localStorage.setItem(CLAVE_RECORDARME, casillaRecordarme.checked ? "si" : "no");
  botonEntrar.disabled = true;
  textoEntrar.textContent = "Entrando…";

  const resultado = await iniciarSesion(campoCorreo.value.trim(), campoContrasena.value);

  botonEntrar.disabled = false;
  textoEntrar.textContent = "Iniciar sesión";

  if (resultado.ok) {
    campoContrasena.value = "";        // no dejar la contraseña en la página
  } else {
    mostrarMensaje(resultado.mensaje);
    campoContrasena.select();          // listo para volver a escribirla
  }
  // Si entró bien, onAuthStateChange (abajo) cambia la vista.
});

// El ojo: el nombre del botón no cambia ("Mostrar contraseña");
// aria-pressed dice si está activado, y el CSS cambia el ícono.
botonMostrar.addEventListener("click", () => {
  const mostrar = campoContrasena.type === "password";
  campoContrasena.type = mostrar ? "text" : "password";
  botonMostrar.setAttribute("aria-pressed", String(mostrar));
});

// "¿Olvidaste tu contraseña?" abre o cierra una nota con qué hacer
botonOlvide.addEventListener("click", () => {
  const abrir = ayudaContrasena.hidden;
  ayudaContrasena.hidden = !abrir;
  botonOlvide.setAttribute("aria-expanded", String(abrir));
});


/* ---------- Cerrar sesión ---------- */

// scope "local": cierra la sesión solo en ESTE navegador. Por defecto
// Supabase la cerraría en todos los dispositivos de la cuenta (salir en
// el celular también te sacaría de la computadora del restaurante).
export async function cerrarSesion() {
  cerrandoSesionAqui = true;
  await cliente.auth.signOut({ scope: "local" });
}

for (const boton of document.querySelectorAll("[data-cerrar-sesion]")) {
  boton.addEventListener("click", cerrarSesion);
}

// ¿Se cerró la sesión en OTRA pestaña? El navegador dispara "storage" en
// las demás pestañas cuando una cambia localStorage. (Supabase lo hace solo
// con su almacén normal; como usamos el nuestro por "Recordarme", lo
// escuchamos aquí.) Cerramos también aquí, y el aviso dirá "Tu sesión se cerró".
window.addEventListener("storage", (evento) => {
  const seBorroLaSesion = evento.key?.endsWith("-auth-token") && evento.newValue === null;
  if (seBorroLaSesion && (vistaActual === "panel" || vistaActual === "sin-permiso")) {
    cliente.auth.signOut({ scope: "local" });
  }
});


/* ---------- Escuchar cambios de sesión ----------
   Supabase avisa cada vez que la sesión cambia, también si se cerró en
   otra pestaña o si expiró y no se pudo renovar. */
cliente.auth.onAuthStateChange((evento, sesion) => {
  // Regla de supabase-js: no llamar a la base de datos DENTRO de este
  // aviso (puede trabarse). setTimeout lo manda a "justo después".
  setTimeout(() => {
    if (evento === "INITIAL_SESSION") {
      if (sesion) revisarPermiso(sesion.user);
      else mostrarVista("login", { moverFoco: false });
    }

    // SIGNED_IN también llega al volver a la pestaña; solo actuamos
    // si estábamos en el login.
    if (evento === "SIGNED_IN" && (vistaActual === "login" || vistaActual === "cargando")) {
      revisarPermiso(sesion.user);
    }

    // Si ya estábamos en el login, es un aviso repetido (por ejemplo, el
    // eco desde otra pestaña): no reemplazamos el mensaje que ya se ve.
    if (evento === "SIGNED_OUT" && vistaActual !== "login") {
      mostrarVista("login");
      mostrarMensaje(
        cerrandoSesionAqui ? "Cerraste sesión." : "Tu sesión se cerró. Vuelve a entrar para seguir editando.",
        "info"
      );
      cerrandoSesionAqui = false;
    }
  }, 0);
});
