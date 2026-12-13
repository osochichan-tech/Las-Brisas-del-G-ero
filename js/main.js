/* ==========================================================================
   main.js — Comportamiento compartido por todas las páginas
   --------------------------------------------------------------------------
   En celular, esconde la barra de navegación al bajar y la muestra otra vez
   al subir, para que no tape la pantalla.

   El estado se guarda como una clase en <html> ("encabezado-oculto") y la
   altura de la barra en la variable CSS --alto-encabezado. Así otras partes
   (como la barra de filtros de la carta) pueden reaccionar solo con CSS.
   ========================================================================== */

// Este archivo se carga como módulo (type="module" en el HTML):
//  - sus variables no se mezclan con las de otros archivos;
//  - funciona en "modo estricto", que marca como error cosas que normalmente
//    pasarían en silencio (como usar una variable sin declararla).

const raiz = document.documentElement;   // la etiqueta <html>
const encabezado = document.querySelector("[data-encabezado]");

// matchMedia permite preguntar desde JS lo mismo que un @media de CSS.
// Coincide con el @media (min-width: 48rem) del CSS: menos de 768px = celular.
const esCelular = window.matchMedia("(max-width: 47.99rem)");

const ZONA_SUPERIOR = 120; // cerca del inicio de la página, la barra siempre se ve
const UMBRAL = 4;          // ignora movimientos muy pequeños (temblor del dedo)

let ultimaPosicion = window.scrollY;

function esconderEncabezado(esconder) {
  // El segundo argumento de toggle dice si la clase debe quedar puesta o no
  raiz.classList.toggle("encabezado-oculto", esconder);
}

function alHacerScroll() {
  const posicion = window.scrollY;
  const diferencia = posicion - ultimaPosicion;

  if (posicion < ZONA_SUPERIOR) {
    esconderEncabezado(false);
    ultimaPosicion = posicion;
    return;
  }

  if (Math.abs(diferencia) < UMBRAL) return;

  // diferencia > 0 → va bajando: escondemos. < 0 → va subiendo: mostramos.
  const bajando = diferencia > 0;
  esconderEncabezado(bajando && esCelular.matches);
  ultimaPosicion = posicion;
}

// Guarda la altura real de la barra en una variable CSS.
// ResizeObserver avisa cada vez que el elemento cambia de tamaño
// (al girar el celular, al cargar las fuentes, etc.).
function medirEncabezado() {
  raiz.style.setProperty("--alto-encabezado", `${encabezado.offsetHeight}px`);
}

if (encabezado) {
  // passive: true le promete al navegador que no vamos a bloquear el scroll,
  // así puede desplazar la página sin esperar a que termine nuestra función.
  window.addEventListener("scroll", alHacerScroll, { passive: true });

  // Si alguien navega con Tab y el foco cae dentro de la barra escondida,
  // la mostramos: nunca debe haber foco en algo invisible.
  encabezado.addEventListener("focusin", () => esconderEncabezado(false));

  // Si la pantalla pasa a tamaño de computadora, la barra vuelve a verse.
  esCelular.addEventListener("change", () => esconderEncabezado(false));

  new ResizeObserver(medirEncabezado).observe(encabezado);
}
