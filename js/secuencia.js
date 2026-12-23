/* =============================================================
   secuencia.js — La torre de mariscos se arma al bajar

   Una "secuencia de imágenes" (image sequence) es un flipbook: 60
   imágenes casi iguales (assets/img/torre/) que, pasadas rápido, parecen
   un video. La diferencia con un video es quién pasa las hojas: aquí es
   el scroll. Bajas y la torre se arma; subes y se desarma.

   Pasos:
     1. Descargamos los 60 cuadros sin estorbarle a la página.
     2. efectos.js nos dice el avance de la escena (0 a 1).
     3. Ese avance lo convertimos en un número de cuadro (0 a 59) y lo
        dibujamos en el <canvas>, que es una hoja en blanco para JavaScript.
     4. Cada texto trae en el HTML su data-llega: el momento en que su piso
        toca el plato. Por eso el título "se arma" junto con la torre.

   Quién NO ve la secuencia: quien pidió "reducir movimiento", quien activó
   el ahorro de datos y quien trae internet lento. Eso lo decide el script
   del <head> (clase "con-secuencia"); sin ella se queda la foto final.
   ============================================================= */

import { avanceDeEscena, tramo } from "./efectos.js";

const CUADROS = 60;
const ULTIMO = CUADROS - 1;
const A_LA_VEZ = 6;            // cuántas descargas al mismo tiempo

// Arranca y frena suave (de 0 a 1), como se mueve algo pesado
const suave = (t) => t * t * (3 - 2 * t);

/* Primero unos cuantos cuadros repartidos (0, 59, 16, 32, 48...) y luego los de
   en medio: así la escena ya se puede mover aunque falten muchos. */
function ordenDeDescarga() {
  const orden = new Set([0, ULTIMO]);     // un Set no guarda repetidos
  for (const salto of [16, 8, 4, 2, 1]) {
    for (let i = 0; i < CUADROS; i += salto) orden.add(i);
  }
  return [...orden];
}

/* Descarga los cuadros en "cuadros" y avisa cada que llega uno. Los primeros 9
   bajan al terminar de cargar la página; el resto espera a que la persona
   empiece a bajar: si solo vino por el teléfono, no le gastamos sus datos. */
function descargar(carpeta, cuadros, alLlegar) {
  const orden = ordenDeDescarga();
  const empezoABajar = new Promise((listo) => {
    if (window.scrollY > 0) listo();
    else window.addEventListener("scroll", listo, { once: true, passive: true });
  });
  let siguiente = 0;

  async function descargador() {
    while (siguiente < orden.length) {
      const turno = siguiente++;
      if (turno >= 9) await empezoABajar;
      const numero = orden[turno];
      const imagen = new Image();
      imagen.src = `assets/img/torre/${carpeta}/${String(numero).padStart(2, "0")}.webp`;
      try {
        await imagen.decode();            // espera a que esté lista para dibujarse
        cuadros[numero] = imagen;
        alLlegar();
      } catch {
        // No llegó (se fue la señal): se dibuja el cuadro vecino y ya
      }
    }
  }
  for (let i = 0; i < A_LA_VEZ; i++) descargador();
}

// El cuadro que toca o, si todavía no llega, el más cercano que sí
function masCercano(cuadros, numero) {
  for (let lejos = 0; lejos < CUADROS; lejos++) {
    if (cuadros[numero - lejos]) return numero - lejos;
    if (cuadros[numero + lejos]) return numero + lejos;
  }
  return -1;
}

export function prepararSecuencia() {
  const torre = document.querySelector("[data-torre]");
  if (!torre || !document.documentElement.classList.contains("con-secuencia")) return;

  const escena = torre.querySelector("[data-torre-escena]");
  const plato = torre.querySelector("[data-torre-plato]");
  const lienzo = torre.querySelector("canvas");
  const pincel = lienzo.getContext("2d");
  const textos = [...torre.querySelectorAll("[data-llega]")];

  const cuadros = [];
  let toca = 0;                // el cuadro que pide el scroll
  let dibujado = -1;           // el que está en el lienzo

  function dibujarCuadro() {
    const numero = masCercano(cuadros, toca);
    if (numero === -1 || numero === dibujado) return;   // ya está: no lo repetimos
    const imagen = cuadros[numero];
    if (dibujado === -1) {     // el primero define el tamaño de la hoja
      lienzo.width = imagen.naturalWidth;
      lienzo.height = imagen.naturalHeight;
    }
    pincel.clearRect(0, 0, lienzo.width, lienzo.height);
    pincel.drawImage(imagen, 0, 0);
    dibujado = numero;
    lienzo.dataset.cuadro = numero;                      // para las pruebas
  }

  function colocar(avance, alto, ancho) {
    // El último 12% del recorrido la torre ya está lista: da tiempo de leer y pedir
    const armado = tramo(avance, 0.03, 0.88);
    toca = Math.round(armado * ULTIMO);
    dibujarCuadro();

    for (const texto of textos) {
      texto.classList.toggle("torre__puesto", armado >= Number(texto.dataset.llega));
    }

    // El plato empieza solo, al centro de la pantalla, y se hace a un lado para
    // dejarle lugar al texto. El CSS decide dónde termina; aquí medimos cuánto
    // le falta para estar al centro. (62%: ahí queda el plato dentro del cuadro)
    const falta = 1 - suave(tramo(armado, 0.30, 0.62));
    const x = (ancho / 2 - (plato.offsetLeft + plato.offsetWidth / 2)) * falta;
    const y = (alto * 0.52 - (plato.offsetTop + plato.offsetHeight * 0.62)) * falta;
    plato.style.transform = falta === 0 ? "" : `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  }

  torre.classList.add("torre--viva");     // a partir de aquí manda el scroll
  colocar(0, escena.offsetHeight, window.innerWidth);
  avanceDeEscena(torre, colocar, 0.25);

  /* Con teclado: si llegas con Tab a un botón que todavía no cae, bajamos hasta
     el final de la escena. Un botón enfocado siempre se tiene que ver. */
  torre.addEventListener("focusin", (evento) => {
    if (!evento.target.closest("[data-llega]:not(.torre__puesto)")) return;
    requestAnimationFrame(() => {
      window.scrollTo({ top: torre.offsetTop + torre.offsetHeight - window.innerHeight, behavior: "instant" });
    });
  });

  // Los cuadros esperan a que cargue lo importante (portada, letras)
  const carpeta = window.matchMedia("(min-width: 48rem)").matches ? "1000" : "640";
  const empezar = () => descargar(carpeta, cuadros, dibujarCuadro);
  if (document.readyState === "complete") empezar();
  else window.addEventListener("load", empezar, { once: true });
}
