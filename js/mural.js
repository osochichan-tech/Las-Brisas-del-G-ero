/* =============================================================
   mural.js — La pintura de la portada se mueve al bajar

   La sección mide casi 2 pantallas de alto y la escena se queda pegada
   (position: sticky, en mural.css). Aquí convertimos "cuánto has
   bajado" en un número de 0 a 1 (el avance) y con él colocamos
   cada recorte:

     0    como en el logo: el pez brincando frente al sol
     0.5  el pez cae de cabeza, el sol se mete, las nubes se abren
     1    la ola del frente ya tapó toda la pantalla

   Solo cambiamos "transform": la tarjeta de video mueve las capas
   ya pintadas, sin volver a calcular la página.
   ============================================================= */

import { alBajar, quieto } from "./efectos.js";

const limitar = (n) => Math.min(1, Math.max(0, n));
// Avance de un tramo: de "desde" a "hasta" lo convierte en 0 a 1
const tramo = (avance, desde, hasta) => limitar((avance - desde) / (hasta - desde));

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

  /* El mouse baja "a brincos" de 100px. En lugar de saltar con él, el avance
     lo alcanza poco a poco: cada cuadro recorre una parte de lo que falta.
     Usamos el tiempo real entre cuadros para que se sienta igual en una
     pantalla de 60 Hz y en una de 120 Hz. */
  let meta = 0;
  let avance = 0;
  let cuadro = 0;
  let antes = 0;
  let alto = window.innerHeight;
  let ancho = window.innerWidth;

  function paso(ahora) {
    const ms = Math.min(50, ahora - antes);
    antes = ahora;
    avance += (meta - avance) * (1 - Math.exp(-ms / 70));
    if (Math.abs(meta - avance) < 0.0006) avance = meta;
    colocar(avance, alto, ancho);
    cuadro = avance === meta ? 0 : requestAnimationFrame(paso);
  }

  alBajar((y, altoVentana) => {
    const cambioMedida = altoVentana !== alto || window.innerWidth !== ancho;
    alto = altoVentana;
    ancho = window.innerWidth;
    const recorrido = portada.offsetHeight - alto;
    meta = recorrido > 0 ? limitar((y - portada.offsetTop) / recorrido) : 0;
    if (!cuadro && (meta !== avance || cambioMedida)) {
      antes = performance.now();
      cuadro = requestAnimationFrame(paso);
    }
  });

  // Las olas se mecen solo mientras la portada está a la vista
  new IntersectionObserver(([entrada]) => {
    portada.classList.toggle("portada--lejos", !entrada.isIntersecting);
  }).observe(portada);
}
