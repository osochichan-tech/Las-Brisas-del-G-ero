/* =============================================================
   carta-efectos.js — Lo dinámico de la carta

     1. Portada: burbujas, rayos, luz que sigue al mouse y parallax
        (los mismos del inicio, desde efectos.js).
     2. Categorías que aparecen al bajar, con desenfoque y SIN moverse:
        si se movieran, un toque rápido al "+" podría caer fuera.
     3. "Antes de pedir": el plato que sale girando y regresa con el
        dibujo del aviso elegido (idea del video del restaurante).
     4. Corrientes de luz arriba de "Antes de pedir".

   Con "reducir movimiento", nada se mueve: solo cambia lo necesario.
   ============================================================= */

import { quieto, crearBurbujas, seguirMouse, prepararParallax, prepararCorrientes } from "./efectos.js";


/* ---------- 2. Categorías que aparecen al bajar ----------
   carta.js dibuja las categorías cuando llegan los datos, y otra vez
   cada que cambias de filtro. MutationObserver nos avisa cada que eso
   pasa, para vigilar las tarjetas nuevas con IntersectionObserver. */

function prepararCategorias() {
  const contenedor = document.querySelector("[data-carta]");
  if (!contenedor || quieto || !("IntersectionObserver" in window)) return;

  // Esta clase "enciende" el CSS que esconde las categorías aún no vistas.
  // La pone JavaScript: sin él, todo se ve normal desde el principio.
  document.documentElement.classList.add("con-categorias-animadas");

  const observador = new IntersectionObserver((entradas) => {
    for (const entrada of entradas) {
      if (!entrada.isIntersecting) continue;
      entrada.target.classList.add("categoria--vista");
      observador.unobserve(entrada.target);
    }
  }, { rootMargin: "0px 0px -40px 0px" });

  const vigilar = () => {
    for (const categoria of contenedor.querySelectorAll(".categoria:not(.categoria--vista)")) {
      observador.observe(categoria);
    }
  };
  new MutationObserver(vigilar).observe(contenedor, { childList: true });
  vigilar();

  // Red de seguridad: nunca debe haber foco del teclado en algo invisible
  contenedor.addEventListener("focusin", (evento) => {
    evento.target.closest(".categoria")?.classList.add("categoria--vista");
  });
}


/* ---------- 3. "Antes de pedir" ----------
   data-activo (en la escena) marca el renglón elegido: cambia de inmediato.
   data-dibujo marca qué dibujo está en el plato: cambia a la MITAD de la
   animación, justo cuando el plato no se ve. Así parece que llega otro. */

const MITAD_DEL_GIRO = 450; // ms: la animación "plato-cambia" dura 900 ms

function prepararAvisos() {
  const escena = document.querySelector(".avisos__escena");
  if (!escena) return;
  const plato = escena.querySelector(".avisos__plato");
  const numero = escena.querySelector("[data-contador-numero]");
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
      numero.textContent = String(indice + 1).padStart(2, "0");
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


crearBurbujas();
seguirMouse();
prepararParallax();
prepararCorrientes();
prepararCategorias();
prepararAvisos();
