/* =============================================================
   carta-efectos.js — Lo dinámico de la carta

     1. Portada: cada recorte de la pintura baja a su propia
        velocidad (parallax, desde efectos.js).
     2. "Antes de pedir": el plato que sale girando y regresa con el
        dibujo del aviso elegido (idea del video del restaurante).

   Los platillos NO se animan al bajar: la carta se consulta con hambre y
   muchas veces seguidas; hacer esperar a que "aparezcan" solo estorba.

   Con "reducir movimiento", nada se mueve: solo cambia lo necesario.
   ============================================================= */

import { pausarLejos, prepararParallax, quieto } from "./efectos.js";


/* ---------- 2. "Antes de pedir" ----------
   data-activo (en la escena) marca el renglón elegido: cambia de inmediato.
   data-dibujo marca qué dibujo está en el plato: cambia a la MITAD de la
   animación, justo cuando el plato no se ve. Así parece que llega otro. */

const MITAD_DEL_GIRO = 450; // ms: la animación "plato-cambia" dura 900 ms

function prepararAvisos() {
  const escena = document.querySelector(".avisos__escena");
  if (!escena) return;
  const plato = escena.querySelector(".avisos__plato");
  const nombre = escena.querySelector("[data-contador-nombre]");
  const renglones = [...escena.querySelectorAll("[data-aviso]")];
  let activo = 0;
  let espera;

  function mostrar(indice) {
    if (indice === activo) return;
    activo = indice;
    escena.dataset.activo = String(indice);

    const cambiarDibujo = () => {
      escena.dataset.dibujo = String(indice);
      nombre.textContent = renglones[indice].querySelector("h3").textContent;
    };
    if (quieto) {
      cambiarDibujo();
      return;
    }
    // Quitar y volver a poner la clase reinicia la animación. Leer
    // offsetWidth en medio obliga al navegador a "darse cuenta" del cambio.
    plato.classList.remove("avisos__plato--cambia");
    void plato.offsetWidth;
    plato.classList.add("avisos__plato--cambia");
    clearTimeout(espera);
    espera = setTimeout(cambiarDibujo, MITAD_DEL_GIRO);
  }

  renglones.forEach((renglon, indice) => {
    renglon.addEventListener("mouseenter", () => mostrar(indice));
    renglon.addEventListener("click", () => mostrar(indice));      // en el celular: tocar
    renglon.addEventListener("focusin", () => mostrar(indice));    // con el teclado
  });
}


prepararParallax();
pausarLejos(document.querySelector("[data-carta-portada]"));
prepararAvisos();
