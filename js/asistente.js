/* ==========================================================================
   asistente.js — La burbuja de ayuda (asistente con IA)
   --------------------------------------------------------------------------
   Reemplaza el botón flotante de WhatsApp por una burbuja que abre una
   pequeña plática. Las preguntas van a nuestra Edge Function de Supabase
   ("asistente"), que es la que habla con Google Gemini.

   Ideas importantes:
   - Si este archivo no carga (sin JavaScript), el enlace de WhatsApp que
     está en el HTML se queda tal cual: la página sigue sirviendo.
   - Todo lo que escribe el asistente se pone con textContent, NUNCA con
     innerHTML. Si la IA (o alguien) manda "<script>…", se ve como texto
     y no se ejecuta. Eso evita un ataque llamado XSS.
   - La plática solo vive en la memoria de esta pestaña: no se guarda.
   ========================================================================== */

import { SUPABASE_URL } from "./supabase-config.js";

const URL_ASISTENTE = `${SUPABASE_URL}/functions/v1/asistente`;
const WHATSAPP = "https://wa.me/527712211301";
const ESPERA_MAXIMA = 20000;   // ms; si Gemini tarda más, dejamos de esperar
const MAX_LETRAS = 500;        // la función rechaza mensajes más largos

const SALUDO =
  "¡Hola! Soy el asistente de Las Brisas del Güero. Pregúntame por la carta, " +
  "precios, horarios o sucursales. Para pedir, usa el botón «+» de la carta.";

const SUGERENCIAS = ["¿Qué horario tienen?", "¿Cuánto cuesta el envío?", "Recomiéndame un coctel"];

// Lo que decimos cuando no hay respuesta, según el error de la función
const AVISOS = {
  "muchas-preguntas": "Fueron muchas preguntas seguidas; espera un minuto.",
  ocupado: "Ahorita estoy recibiendo muchas preguntas.",
};
const AVISO_GENERAL = "Ahorita no puedo contestar.";


/* ---------- Armar la burbuja y el panel ---------- */

const enlaceFlotante = document.querySelector(".burbuja-flotante--whatsapp");

if (enlaceFlotante) {
  // El HTML es fijo (no lleva nada que escriba el usuario), por eso aquí
  // sí podemos usar una plantilla de texto.
  enlaceFlotante.insertAdjacentHTML("afterend", `
    <button class="burbuja-flotante burbuja-flotante--asistente" type="button"
            aria-label="Abrir el asistente" aria-expanded="false" aria-controls="asistente">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A1.5 1.5 0 0 1 4 14.5z"/>
        <circle cx="8.5" cy="9.5" r="1"/><circle cx="12" cy="9.5" r="1"/><circle cx="15.5" cy="9.5" r="1"/>
      </svg>
    </button>

    <section class="asistente" id="asistente" role="dialog" aria-modal="false"
             aria-labelledby="asistente-titulo" hidden>
      <header class="asistente__cabeza">
        <div>
          <h2 class="asistente__titulo" id="asistente-titulo">Asistente de Las Brisas</h2>
          <p class="asistente__sub">Respuestas automáticas: pueden equivocarse</p>
        </div>
        <button class="asistente__cerrar" type="button" aria-label="Cerrar el asistente" data-asistente-cerrar>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </header>

      <!-- role="log": lo nuevo se lee solo en voz alta. tabindex="0": si la
           plática es larga, con el teclado también se puede desplazar -->
      <div class="asistente__platica" role="log" tabindex="0" aria-label="Plática" data-asistente-platica></div>
      <p class="asistente__escribiendo" data-asistente-escribiendo hidden>
        <span></span><span></span><span></span>
        <span class="solo-lector">Escribiendo…</span>
      </p>

      <div class="asistente__sugerencias">
        ${SUGERENCIAS.map((s) => `<button class="asistente__sugerencia" type="button" data-asistente-sugerencia>${s}</button>`).join("")}
      </div>

      <form class="asistente__forma" data-asistente-forma>
        <label class="solo-lector" for="asistente-pregunta">Escribe tu pregunta</label>
        <input class="asistente__caja" id="asistente-pregunta" type="text"
               maxlength="${MAX_LETRAS}" autocomplete="off" placeholder="Escribe tu pregunta…">
        <button class="asistente__enviar" type="submit" aria-label="Enviar pregunta" data-asistente-enviar>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>
        </button>
      </form>

      <p class="asistente__pie">
        No escribas datos personales aquí.
        <a href="${WHATSAPP}" target="_blank" rel="noopener">Hablar con una persona por WhatsApp</a>
      </p>
    </section>`);

  // El enlace flotante ya no hace falta: WhatsApp sigue dentro del panel
  enlaceFlotante.remove();
  prepararAsistente();
}


/* ---------- Comportamiento ---------- */

function prepararAsistente() {
  const burbuja = document.querySelector(".burbuja-flotante--asistente");
  const panel = document.querySelector("#asistente");
  const lista = panel.querySelector("[data-asistente-platica]");
  const escribiendo = panel.querySelector("[data-asistente-escribiendo]");
  const forma = panel.querySelector("[data-asistente-forma]");
  const caja = panel.querySelector("#asistente-pregunta");
  const enviar = panel.querySelector("[data-asistente-enviar]");

  // Lo que se manda a la función. El saludo fijo NO entra: no hace falta
  // que la IA lo lea, y así cada pregunta pesa menos.
  const platica = [];
  let esperando = false;

  agregarBurbuja("asistente", SALUDO);

  function abrir() {
    panel.hidden = false;
    burbuja.setAttribute("aria-expanded", "true");
    caja.focus();
  }

  function cerrar() {
    panel.hidden = true;
    burbuja.setAttribute("aria-expanded", "false");
    burbuja.focus();   // el foco regresa a donde estaba la persona
  }

  burbuja.addEventListener("click", () => (panel.hidden ? abrir() : cerrar()));
  panel.querySelector("[data-asistente-cerrar]").addEventListener("click", cerrar);
  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape") cerrar();
  });

  forma.addEventListener("submit", (e) => {
    e.preventDefault();   // sin esto, el formulario recargaría la página
    preguntar(caja.value);
  });
  for (const boton of panel.querySelectorAll("[data-asistente-sugerencia]")) {
    boton.addEventListener("click", () => preguntar(boton.textContent));
  }

  /** Agrega un globo a la plática. `enlace` es opcional (para los avisos). */
  function agregarBurbuja(rol, texto, enlace) {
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
    lista.append(globo);
    lista.scrollTop = lista.scrollHeight;   // baja hasta el último mensaje
  }

  function ocupado(si) {
    esperando = si;
    escribiendo.hidden = !si;
    enviar.disabled = si;
    for (const b of panel.querySelectorAll("[data-asistente-sugerencia]")) b.disabled = si;
  }

  async function preguntar(textoCrudo) {
    const texto = textoCrudo.trim().slice(0, MAX_LETRAS);
    if (!texto || esperando) return;

    caja.value = "";
    agregarBurbuja("cliente", texto);
    platica.push({ rol: "cliente", texto });
    ocupado(true);

    const respuesta = await pedirRespuesta(platica);
    ocupado(false);

    if (respuesta.ok) {
      platica.push({ rol: "asistente", texto: respuesta.texto });
      agregarBurbuja("asistente", respuesta.texto);
    } else {
      // La pregunta sin respuesta se quita de la plática que mandamos, para
      // que la siguiente no lleve dos preguntas seguidas del cliente.
      platica.pop();
      agregarBurbuja("asistente", `${AVISOS[respuesta.error] ?? AVISO_GENERAL} Escríbenos por`, "WhatsApp y enseguida te atendemos.");
    }
    caja.focus();
  }
}


/* ---------- Hablar con la función ---------- */

/** @returns {Promise<{ok: true, texto: string} | {ok: false, error: string}>} */
async function pedirRespuesta(platica) {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), ESPERA_MAXIMA);
  try {
    const r = await fetch(URL_ASISTENTE, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mensajes: platica }),
      signal: control.signal,
    });
    const datos = await r.json().catch(() => ({}));
    if (r.ok && typeof datos.respuesta === "string") return { ok: true, texto: datos.respuesta };
    return { ok: false, error: datos.error ?? "desconocido" };
  } catch {
    return { ok: false, error: "sin-red" };
  } finally {
    clearTimeout(temporizador);
  }
}
