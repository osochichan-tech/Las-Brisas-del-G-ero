/* =============================================================
   mural.js — La pintura de la portada se mueve al bajar

   La sección mide casi 2 pantallas de alto y la escena se queda pegada
   (position: sticky, en mural.css). efectos.js convierte "cuánto has
   bajado" en un número de 0 a 1 (el avance) y con él colocamos aquí
   cada recorte:

     0    como en el logo: el pez brincando frente al sol
     0.5  el pez cae de cabeza, el sol se mete, las nubes se abren
     1    la ola del frente ya tapó toda la pantalla

   Solo cambiamos "transform": la tarjeta de video mueve las capas
   ya pintadas, sin volver a calcular la página.
   ============================================================= */

import { avanceDeEscena, tramo, quieto } from "./efectos.js";

export function prepararMural() {
  const portada = document.querySelector("[data-portada]");
  if (!portada || quieto) return;

  const capa = {};
  for (const c of portada.querySelectorAll("[data-capa]")) capa[c.dataset.capa] = c;
  const texto = portada.querySelector("[data-portada-texto]");

  /* p = avance (0 a 1), alto y ancho = medidas de la pantalla en px */
  function colocar(p, alto, ancho) {
    const mover = (elemento, x, y, giro = 0) => {
      // En 0 lo dejamos sin transform: queda exactamente como lo puso el CSS
      elemento.style.transform = p === 0 ? "" : `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${giro.toFixed(2)}deg)`;
    };

    mover(capa.cielo, 0, alto * 0.2 * p, 9 * p);
    mover(capa["nube-a"], ancho * -0.16 * p, alto * 0.05 * p);
    mover(capa["nube-c"], ancho * -0.10 * p, alto * 0.03 * p);
    mover(capa["nube-b"], ancho * 0.16 * p, alto * 0.05 * p);
    mover(capa["nube-d"], ancho * 0.10 * p, alto * 0.03 * p);

    // Un salto de verdad es una parábola: cae despacio y luego más rápido (p²)
    const caida = tramo(p, 0, 0.78);
    mover(capa.pez, ancho * -0.05 * caida, alto * (0.06 * caida + 0.72 * caida * caida), -62 * caida);

    mover(capa["ola-fondo"], 0, alto * -0.10 * p);
    mover(capa["ola-media"], 0, alto * -0.20 * p);
    mover(texto, 0, alto * -0.10 * p);

    // La ola del frente arranca despacio y llega justo a tapar toda la pantalla.
    // Sube lo que le falta para llegar arriba (93%) más su propia cresta.
    const cresta = capa["ola-frente"].offsetWidth * 0.075;
    mover(capa["ola-frente"], 0, -(alto * 0.93 + cresta) * Math.pow(p, 1.5));
  }

  avanceDeEscena(portada, colocar);

  // Las olas se mecen solo mientras la portada está a la vista
  new IntersectionObserver(([entrada]) => {
    portada.classList.toggle("portada--lejos", !entrada.isIntersecting);
  }).observe(portada);
}
