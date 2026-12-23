/* ==========================================================================
   asistente.js — "Pregúntale al Güero" (asistente con IA)
   --------------------------------------------------------------------------
   Una burbuja abajo a la izquierda que abre una pequeña plática. Las
   preguntas van a la app de Floot (/_api/asistente), que es la que habla con
   la IA y se paga con los créditos de Floot. Ver README, "Asistente con IA".

   Ideas importantes:
   - El botón de WhatsApp sigue en su lugar (abajo a la derecha). Si este
     archivo no carga, la página funciona igual, solo sin asistente.
   - Todo lo que escribe la IA se pone con textContent, NUNCA con innerHTML.
     Si llega "<script>…", se ve como texto y no se ejecuta (evita XSS).
   - La plática solo vive en la memoria de esta pestaña: no se guarda.
   ========================================================================== */

import { URL_FLOOT } from "./floot-config.js";

const URL_ASISTENTE = `${URL_FLOOT}/asistente`;
const WHATSAPP = "https://wa.me/527712211301";
const LOGO = "assets/img/logo-brisas.webp";
const ESPERA_MAXIMA = 25000;   // ms; si la IA tarda más, dejamos de esperar
const MAX_LETRAS = 500;        // la función rechaza mensajes más largos

const SALUDO =
  "¡Quiubo! Soy el Güero 🦐 Pregúntame lo que quieras de la carta, precios u horarios.";

// Con el QR de una mesa la persona ya está aquí: ni horarios ni WhatsApp, su mesero la atiende.
// Es una función porque mesa-vista.js puede quitar la clase si el QR estaba mal hecho.
const enMesa = () => document.documentElement.classList.contains("en-mesa");

const SUGERENCIAS = ["¿Qué me recomiendas?", "¿Cuánto cuesta el buffet?", "¿Qué hay para niños?", enMesa() ? "¿Qué platillos no pican?" : "¿A qué hora abren?"];

// Lo que decimos cuando no hay respuesta, según el error de Floot
const AVISOS = {
  "muchas-preguntas": "Fueron muchas preguntas seguidas; espera un momento.",
  "sin-creditos": "El asistente está descansando.",
};
const AVISO_GENERAL = "Uy, se me cruzaron los cables.";


/* ---------- Armar la burbuja y el panel ---------- */

// El HTML es fijo (no lleva nada que escriba el usuario), por eso aquí sí
// podemos usar una plantilla de texto.
document.body.insertAdjacentHTML("beforeend", `
  <aside class="asistente-zona" aria-label="Asistente">
    <button class="asistente-boton" type="button" aria-label="Pregúntale al Güero" aria-expanded="false" aria-controls="asistente">
      <img src="${LOGO}" alt="" width="48" height="48">
      <span class="asistente-boton__texto">Pregúntale al Güero</span>
    </button>

    <section class="asistente" id="asistente" role="dialog" aria-modal="false"
             aria-labelledby="asistente-titulo" inert>
      <header class="asistente__cabeza">
        <img src="${LOGO}" alt="" width="42" height="42">
        <div>
          <h2 class="asistente__titulo" id="asistente-titulo">El Güero</h2>
          <p class="asistente__sub"><span class="asistente__punto" aria-hidden="true"></span> Asistente con IA · puede equivocarse</p>
        </div>
        <button class="asistente__cerrar" type="button" aria-label="Cerrar el asistente" data-asistente-cerrar>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </header>

      <!-- role="log": lo nuevo se lee solo en voz alta. tabindex="0": si la
           plática es larga, con el teclado también se puede desplazar -->
      <div class="asistente__platica" role="log" tabindex="0" aria-label="Plática" data-asistente-platica>
        <div class="asistente__sugerencias" data-asistente-sugerencias>
          ${SUGERENCIAS.map((s) => `<button class="asistente__sugerencia" type="button">${s}</button>`).join("")}
        </div>
      </div>

      <form class="asistente__forma" data-asistente-forma>
        <label class="solo-lector" for="asistente-pregunta">Escribe tu pregunta</label>
        <input class="asistente__caja" id="asistente-pregunta" type="text"
               maxlength="${MAX_LETRAS}" autocomplete="off" placeholder="Escribe tu pregunta…">
        <button class="asistente__enviar" type="submit" aria-label="Enviar pregunta" data-asistente-enviar>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
        </button>
      </form>

      <p class="asistente__pie">
        No escribas datos personales.
        <a href="${WHATSAPP}" target="_blank" rel="noopener">Hablar con una persona</a>
      </p>
    </section>
  </aside>`);

const boton = document.querySelector(".asistente-boton");
const panel = document.querySelector("#asistente");
const lista = panel.querySelector("[data-asistente-platica]");
const sugerencias = panel.querySelector("[data-asistente-sugerencias]");
const forma = panel.querySelector("[data-asistente-forma]");
const caja = panel.querySelector("#asistente-pregunta");
const enviar = panel.querySelector("[data-asistente-enviar]");

// Lo que se manda a Floot. El saludo fijo NO entra: la IA no lo necesita.
const platica = [];
let esperando = false;
let escribiendo = null;   // el globo de "…" mientras la IA piensa

agregarGlobo("asistente", SALUDO);


/* ---------- Abrir y cerrar ---------- */

function abrir() {
  panel.inert = false;              // inert = no se puede tocar ni enfocar
  panel.classList.add("asistente--abierto");
  boton.classList.add("asistente-boton--oculto");
  boton.setAttribute("aria-expanded", "true");
  caja.focus({ preventScroll: true });
}

function cerrar() {
  panel.inert = true;
  panel.classList.remove("asistente--abierto");
  boton.classList.remove("asistente-boton--oculto");
  boton.setAttribute("aria-expanded", "false");
  boton.focus();   // el foco regresa a donde estaba la persona
}

boton.addEventListener("click", () => (panel.inert ? abrir() : cerrar()));
panel.querySelector("[data-asistente-cerrar]").addEventListener("click", cerrar);
panel.addEventListener("keydown", (e) => {
  if (e.key === "Escape") cerrar();
});

forma.addEventListener("submit", (e) => {
  e.preventDefault();   // sin esto, el formulario recargaría la página
  preguntar(caja.value);
});
for (const b of sugerencias.querySelectorAll("button")) {
  b.addEventListener("click", () => preguntar(b.textContent));
}


/* ---------- La plática ---------- */

/** Agrega un globo. `enlace` es opcional (para los avisos con WhatsApp). */
function agregarGlobo(rol, texto, enlace) {
  const globo = document.createElement("p");
  globo.className = `asistente__globo asistente__globo--${rol}`;
  globo.textContent = texto;   // texto, nunca HTML (ver arriba: XSS)
  if (enlace) {
    const a = document.createElement("a");
    a.href = WHATSAPP;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = enlace;
    globo.append(" ", a);
  }
  poner(globo);
}

/** Pone algo en la plática: antes de las sugerencias si siguen ahí, o al final. */
function poner(nodo) {
  if (sugerencias.isConnected) lista.insertBefore(nodo, sugerencias);
  else lista.append(nodo);
  bajar();
}

function bajar() {
  lista.scrollTop = lista.scrollHeight;   // hasta el último mensaje
}

function ocupado(si) {
  esperando = si;
  enviar.disabled = si;
  if (si) {
    escribiendo = document.createElement("p");
    escribiendo.className = "asistente__globo asistente__globo--asistente asistente__escribiendo";
    escribiendo.innerHTML = '<span></span><span></span><span></span><span class="solo-lector">El Güero está escribiendo…</span>';
    poner(escribiendo);
  } else {
    escribiendo?.remove();
  }
}

async function preguntar(textoCrudo) {
  const texto = textoCrudo.trim().slice(0, MAX_LETRAS);
  if (!texto || esperando) return;

  sugerencias.remove();   // después de la primera pregunta ya no hacen falta
  caja.value = "";
  agregarGlobo("cliente", texto);
  platica.push({ rol: "cliente", texto });
  ocupado(true);

  const respuesta = await pedirRespuesta(platica);
  ocupado(false);

  if (respuesta.ok) {
    platica.push({ rol: "asistente", texto: respuesta.texto });
    agregarGlobo("asistente", respuesta.texto);
  } else {
    // La pregunta sin respuesta se quita de lo que mandamos, para que la
    // siguiente no lleve dos preguntas seguidas del cliente.
    platica.pop();
    const aviso = AVISOS[respuesta.error] ?? AVISO_GENERAL;
    if (enMesa()) agregarGlobo("asistente", `${aviso} Pregúntale a tu mesero.`);
    else agregarGlobo("asistente", `${aviso} Escríbenos por`, "WhatsApp y enseguida te atendemos.");
  }
  if (!panel.inert) caja.focus({ preventScroll: true });
}


/* ---------- Hablar con Floot ---------- */

/** @returns {Promise<{ok: true, texto: string} | {ok: false, error: string}>} */
async function pedirRespuesta(mensajes) {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), ESPERA_MAXIMA);
  try {
    const r = await fetch(URL_ASISTENTE, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mensajes, ...(enMesa() && { mesa: true }) }),
      signal: control.signal,
    });
    const datos = await r.json().catch(() => ({}));
    if (r.ok && typeof datos.respuesta === "string") return { ok: true, texto: datos.respuesta };
    // Si Floot mismo nos frena (demasiadas peticiones), también es "muchas preguntas"
    if (r.status === 429) return { ok: false, error: "muchas-preguntas" };
    return { ok: false, error: datos.error ?? "desconocido" };
  } catch {
    return { ok: false, error: "sin-red" };
  } finally {
    clearTimeout(temporizador);
  }
}
