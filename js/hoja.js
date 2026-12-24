/* =============================================================
   hoja.js — Cerrar una hoja jalándola hacia abajo (celular)

   La usan la hoja del platillo y "Tu pedido". Sigue las reglas de Vaul,
   la hoja de Emil Kowalski:
     - se mueve pegada al dedo, sin retraso;
     - hacia arriba se resiste como liga, en vez de toparse con pared;
     - un jalón rápido la cierra aunque sea corto: cuenta la rapidez,
       no solo la distancia;
     - si la sueltas antes, regresa sola desde donde iba.
   El botón ✕ y la tecla Escape siguen ahí: jalar es un atajo, no la única forma.
   ============================================================= */

const RAPIDEZ = 0.11;     // px por milisegundo: con esto ya es un "jalón"
const MINIMO = 20;        // px: menos que esto es un dedo que tembló al tocar
const PARTE = 1 / 3;      // soltarla más abajo que un tercio de su altura también la cierra

const esCelular = matchMedia("(max-width: 47.99rem)");   // la misma medida que .hoja en carta.css

/** Hace que `dialogo` se pueda cerrar jalando la parte marcada con [data-agarradera]. */
export function jalarParaCerrar(dialogo) {
  const agarradera = dialogo.querySelector("[data-agarradera]");
  let jalon = null;       // { dedo, desde, base, hora } mientras un dedo la trae

  agarradera.addEventListener("pointerdown", (evento) => {
    // Un dedo a la vez (el segundo la haría brincar), y los botones siguen siendo botones
    if (jalon || !esCelular.matches || evento.target.closest("button")) return;
    jalon = {
      dedo: evento.pointerId,
      desde: evento.clientY,
      hora: evento.timeStamp,
      // Si todavía venía subiendo, la agarramos donde va y no donde iba a quedar
      base: new DOMMatrix(getComputedStyle(dialogo).transform).m42,
    };
    // Aunque el dedo se salga de la agarradera, sus movimientos nos siguen llegando
    agarradera.setPointerCapture(evento.pointerId);
  });

  agarradera.addEventListener("pointermove", (evento) => {
    if (evento.pointerId !== jalon?.dedo) return;
    dialogo.classList.add("hoja--jalando");              // sin transición: va con el dedo
    const y = jalon.base + evento.clientY - jalon.desde;
    dialogo.style.transform = `translateY(${y < 0 ? comoLiga(y) : y}px)`;
  });

  function soltar(evento) {
    if (evento.pointerId !== jalon?.dedo) return;
    const distancia = evento.clientY - jalon.desde;
    const rapidez = distancia / (evento.timeStamp - jalon.hora);
    const cerrar = evento.type === "pointerup" && distancia > MINIMO
      && (rapidez > RAPIDEZ || distancia > dialogo.offsetHeight * PARTE);
    jalon = null;
    dialogo.classList.remove("hoja--jalando");
    if (cerrar) dialogo.close();
    // Al quitar nuestro transform, el CSS la lleva desde donde quedó: a su lugar o afuera
    dialogo.style.transform = "";
  }
  agarradera.addEventListener("pointerup", soltar);
  agarradera.addEventListener("pointercancel", soltar);
}

// Cada pixel de más cuenta menos: 25 px de dedo mueven 7; 100 px mueven 15
const comoLiga = (y) => -1.5 * Math.sqrt(-y);


/** Cambia lo que hay adentro sin que la hoja brinque: su orilla de arriba se desliza de donde
 *  estaba a donde queda. Se mueve con transform, así el navegador no reacomoda nada en cada cuadro. */
export function cambiarSinBrincar(dialogo, cambiar) {
  const antes = dialogo.offsetHeight;
  cambiar();
  const crecio = dialogo.offsetHeight - antes;        // negativo si se encogió
  if (!crecio || !dialogo.open || !esCelular.matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Al encogerse empieza más arriba y abajo quedaría un hueco: lo tapa una sombra del mismo color
  const boxShadow = `0 ${Math.abs(crecio)}px 0 var(--color-oceano)`;
  dialogo.animate(
    [{ transform: `translateY(${crecio}px)`, boxShadow }, { transform: "none", boxShadow }],
    { duration: 240, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },   // --ease-out
  );
}
