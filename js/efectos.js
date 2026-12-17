/* =============================================================
   efectos.js — Efectos que comparten el inicio y la carta

   Cada página trae su propio archivo (inicio.js, carta-efectos.js)
   y desde ahí llama a estas funciones. Así el mismo efecto no se
   escribe dos veces: si hay que arreglarlo, se arregla aquí.

   Qué hay aquí:
     - quieto / conMouse: preguntas al sistema que todos usan
     - crearBurbujas(): llena cada .burbujas con círculos que suben
     - seguirMouse(): la luz dorada de [data-foco] sigue al mouse
     - alBajar(funcion): corre "funcion" una vez por cuadro al bajar
     - prepararParallax(): [data-parallax] baja más lento que la página
     - prepararCorrientes(): cada .corrientes se dibuja al bajar
   ============================================================= */

// Si la persona pidió "reducir movimiento" en su sistema, nada se mueve solo
export const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// Inclinar tarjetas o mover la luz solo tiene sentido con un mouse
export const conMouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;


/* ---------- Burbujas ----------
   14 círculos con tamaño, lugar y velocidad distintos. Los números salen
   de multiplicar el índice: se ven "al azar" pero son siempre iguales,
   así la página no cambia en cada visita. */
export function crearBurbujas() {
  if (quieto) return;
  for (const caja of document.querySelectorAll(".burbujas")) {
    for (let i = 0; i < 14; i++) {
      const burbuja = document.createElement("span");
      burbuja.style.setProperty("--tamano", `${6 + ((i * 7) % 18)}px`);
      burbuja.style.setProperty("--x", `${40 + ((i * 37) % 58)}%`);
      burbuja.style.setProperty("--duracion", `${9 + ((i * 3) % 8)}s`);
      burbuja.style.setProperty("--retraso", `${i * -1.3}s`);   // negativo: ya van subiendo al cargar
      caja.append(burbuja);
    }
  }
}


/* ---------- Luz que sigue al mouse ----------
   Solo guardamos la posición en dos variables CSS (--mx, --my);
   el degradado de .foco-portada hace el dibujo. */
export function seguirMouse() {
  if (quieto || !conMouse) return;
  for (const zona of document.querySelectorAll("[data-foco]")) {
    zona.addEventListener("mousemove", (evento) => {
      const caja = zona.getBoundingClientRect();
      zona.style.setProperty("--mx", `${evento.clientX - caja.left}px`);
      zona.style.setProperty("--my", `${evento.clientY - caja.top}px`);
    });
  }
}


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


/* ---------- Corrientes de luz ----------
   Se dibujan mientras suben de abajo de la pantalla hasta el 40% de
   arriba (--trazo de 0 a 1; el CSS hace el resto). */
export function prepararCorrientes() {
  for (const corrientes of document.querySelectorAll(".corrientes")) {
    alBajar((y, altoVentana) => {
      const arriba = corrientes.getBoundingClientRect().top;
      const trazo = Math.min(1, Math.max(0, (altoVentana - arriba) / (altoVentana * 0.6)));
      corrientes.style.setProperty("--trazo", trazo.toFixed(3));
    });
  }
}
