/* =============================================================
   efectos.js — Efectos que comparten el inicio y la carta

   Cada página trae su propio archivo (inicio.js, carta-efectos.js)
   y desde ahí llama a estas funciones. Así el mismo efecto no se
   escribe dos veces: si hay que arreglarlo, se arregla aquí.

   Qué hay aquí:
     - quieto / conMouse: preguntas al sistema que todos usan
     - alBajar(funcion): corre "funcion" una vez por cuadro al bajar
     - prepararParallax(): [data-parallax] baja más lento que la página
   ============================================================= */

// Si la persona pidió "reducir movimiento" en su sistema, nada se mueve solo
export const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// Inclinar la mesa o cambiar de plato al pasar encima solo tiene sentido con un mouse
export const conMouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;


/* ---------- Todo lo que depende del scroll, una vez por cuadro ----------
   El evento scroll se dispara muchas veces por cuadro. Juntamos todas las
   funciones en una lista y las corremos UNA vez por cuadro con
   requestAnimationFrame (lo que la pantalla alcanza a dibujar). */

const alBajarLista = [];
let cuadroPedido = false;

function correrCuadro() {
  cuadroPedido = false;
  const y = window.scrollY;
  const altoVentana = window.innerHeight;
  for (const funcion of alBajarLista) funcion(y, altoVentana);
}

function pedirCuadro() {
  if (cuadroPedido) return;
  cuadroPedido = true;
  requestAnimationFrame(correrCuadro);
}

export function alBajar(funcion) {
  if (quieto) return;
  if (alBajarLista.length === 0) {
    window.addEventListener("scroll", pedirCuadro, { passive: true });
    window.addEventListener("resize", pedirCuadro);
  }
  alBajarLista.push(funcion);
  funcion(window.scrollY, window.innerHeight);   // primera vez: acomoda todo ya
}


/* ---------- Parallax ----------
   La foto baja a 35% de la velocidad de la página: parece más lejana.
   Solo mientras su sección se ve. */
export function prepararParallax() {
  for (const foto of document.querySelectorAll("[data-parallax]")) {
    const seccion = foto.closest("section");
    alBajar((y) => {
      if (y < seccion.offsetTop + seccion.offsetHeight) {
        foto.style.transform = `translateY(${y * 0.35}px) scale(1.04)`;
      }
    });
  }
}
