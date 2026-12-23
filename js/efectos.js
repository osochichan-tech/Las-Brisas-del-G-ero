/* =============================================================
   efectos.js — Efectos que comparten el inicio y la carta

   Cada página trae su propio archivo (inicio.js, carta-efectos.js)
   y desde ahí llama a estas funciones. Así el mismo efecto no se
   escribe dos veces: si hay que arreglarlo, se arregla aquí.

   Qué hay aquí:
     - quieto / conMouse: preguntas al sistema que todos usan
     - alBajar(funcion): corre "funcion" una vez por cuadro al bajar
     - avanceDeEscena(seccion, dibujar): convierte "cuánto has bajado" en
       un número de 0 a 1; lo usan las escenas pegadas (portada y torre)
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


/* ---------- Escenas que se mueven al bajar ----------
   Una escena es una sección más alta que la pantalla con algo adentro que
   se queda pegado (position: sticky). Mientras bajas ese tramo extra, el
   avance va de 0 (apenas empieza) a 1 (ya terminó) y con ese número cada
   escena decide qué dibujar. */

export const limitar = (n) => Math.min(1, Math.max(0, n));
// Avance de un tramo: de "desde" a "hasta" lo convierte en 0 a 1
export const tramo = (avance, desde, hasta) => limitar((avance - desde) / (hasta - desde));

/* El mouse baja "a brincos" de 100px. En lugar de saltar con él, el avance lo
   alcanza poco a poco: cada cuadro recorre una parte de lo que falta. Usamos el
   tiempo real entre cuadros para que se sienta igual en una pantalla de 60 Hz y
   en una de 120 Hz.
     dibujar(avance, alto, ancho): lo que hace cada escena con el número
     adelanto: cuántas pantallas ANTES de pegarse empieza a contar */
export function avanceDeEscena(seccion, dibujar, adelanto = 0) {
  let meta = 0;
  let avance = 0;
  let cuadro = 0;
  let antes = null;            // cuándo fue el cuadro anterior (null: no hay movimiento)
  let alto = window.innerHeight;
  let ancho = window.innerWidth;

  // "ahora" lo da el navegador y solo se compara con otro "ahora". No se mezcla con
  // performance.now(): son relojes distintos y la resta podía salir negativa.
  function paso(ahora) {
    const ms = antes === null ? 16 : Math.min(50, ahora - antes);   // 16 ms = un cuadro a 60 Hz
    antes = ahora;
    avance += (meta - avance) * (1 - Math.exp(-ms / 70));
    if (Math.abs(meta - avance) < 0.0006) avance = meta;
    dibujar(avance, alto, ancho);
    if (avance !== meta) {
      cuadro = requestAnimationFrame(paso);
    } else {                   // ya llegó: dejamos de gastar batería
      cuadro = 0;
      antes = null;
    }
  }

  alBajar((y, altoVentana) => {
    const cambioMedida = altoVentana !== alto || window.innerWidth !== ancho;
    alto = altoVentana;
    ancho = window.innerWidth;
    const desde = seccion.offsetTop - alto * adelanto;
    const hasta = seccion.offsetTop + seccion.offsetHeight - alto;
    meta = hasta > desde ? limitar((y - desde) / (hasta - desde)) : 0;
    if (!cuadro && (meta !== avance || cambioMedida)) cuadro = requestAnimationFrame(paso);
  });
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
