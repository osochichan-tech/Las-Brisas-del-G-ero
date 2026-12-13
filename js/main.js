/* ==========================================================================
   main.js — Comportamiento compartido por todas las páginas
   --------------------------------------------------------------------------
   Por ahora hace una sola cosa: en celular, esconder la barra de navegación
   al bajar y mostrarla otra vez al subir, para que no tape la pantalla.
   ========================================================================== */

// "use strict" hace que JavaScript marque como error cosas que normalmente
// dejaría pasar en silencio (por ejemplo, usar una variable sin declararla).
"use strict";

const encabezado = document.querySelector("[data-encabezado]");

// matchMedia permite preguntar desde JS lo mismo que un @media de CSS.
// Coincide con el @media (min-width: 48rem) del CSS: menos de 768px = celular.
const esCelular = window.matchMedia("(max-width: 47.99rem)");

const ZONA_SUPERIOR = 120; // cerca del inicio de la página, la barra siempre se ve
const UMBRAL = 4;          // ignora movimientos muy pequeños (temblor del dedo)

let ultimaPosicion = window.scrollY;

function alHacerScroll() {
  const posicion = window.scrollY;
  const diferencia = posicion - ultimaPosicion;

  if (posicion < ZONA_SUPERIOR) {
    encabezado.classList.remove("encabezado--oculto");
    ultimaPosicion = posicion;
    return;
  }

  if (Math.abs(diferencia) < UMBRAL) return;

  // diferencia > 0 → va bajando: escondemos. < 0 → va subiendo: mostramos.
  // El segundo argumento de toggle dice si la clase debe quedar puesta o no.
  const bajando = diferencia > 0;
  encabezado.classList.toggle("encabezado--oculto", bajando && esCelular.matches);
  ultimaPosicion = posicion;
}

// Si alguien navega con Tab y el foco cae dentro de la barra escondida,
// la mostramos: nunca debe haber foco en algo invisible.
function alRecibirFoco() {
  encabezado.classList.remove("encabezado--oculto");
}

if (encabezado) {
  // passive: true le promete al navegador que no vamos a bloquear el scroll,
  // así puede desplazar la página sin esperar a que termine nuestra función.
  window.addEventListener("scroll", alHacerScroll, { passive: true });
  encabezado.addEventListener("focusin", alRecibirFoco);

  // Si la pantalla pasa a tamaño de computadora, la barra vuelve a verse.
  esCelular.addEventListener("change", alRecibirFoco);
}
