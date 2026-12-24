/* =============================================================
   ocupar.js — Un botón mientras se manda algo

   Cambia su texto y ya no acepta otro toque. Se usa aria-disabled y no
   disabled porque un botón con disabled pierde el foco, y quien va con
   teclado tendría que empezar desde arriba si algo falla.

   `lugar` es dónde va el texto: el botón entero o, si trae más cosas
   adentro, nada más una de sus partes.
   ============================================================= */

export function ocupar(boton, texto, lugar = boton) {
  boton.setAttribute("aria-disabled", "true");
  lugar.textContent = texto;
}

export function desocupar(boton, texto, lugar = boton) {
  boton.removeAttribute("aria-disabled");
  lugar.textContent = texto;
}

export const estaOcupado = (boton) => boton.hasAttribute("aria-disabled");
