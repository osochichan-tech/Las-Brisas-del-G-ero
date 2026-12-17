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


/* ==========================================================================
   Entrada de secciones
   --------------------------------------------------------------------------
   IntersectionObserver avisa cuando un elemento entra a la pantalla, sin
   tener que revisar la posición en cada scroll (es mucho más eficiente).
   Al entrar, la sección recibe "entrada-visible" y el CSS hace la animación.
   ========================================================================== */

function prepararEntradas() {
  if (!raiz.classList.contains("con-entradas")) return;

  const observador = new IntersectionObserver(
    (entradas) => {
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        entrada.target.classList.add("entrada-visible");
        // Una sola vez: dejamos de vigilarla para que no se repita al subir y bajar
        observador.unobserve(entrada.target);
      }
    },
    // Se activa cuando la sección ya asomó un poco (60px dentro de la pantalla)
    { rootMargin: "0px 0px -60px 0px" }
  );

  for (const seccion of document.querySelectorAll("[data-seccion-entrada]")) {
    observador.observe(seccion);

    // Red de seguridad: si el foco del teclado cae dentro de una sección que aún
    // no aparece, la mostramos de inmediato. Nunca debe haber foco en algo invisible.
    seccion.addEventListener("focusin", () => {
      seccion.classList.add("entrada-visible");
      observador.unobserve(seccion);
    }, { once: true });
  }
}

prepararEntradas();


/* ==========================================================================
   Barra de progreso y menú sólido
   --------------------------------------------------------------------------
   Una línea arriba de la página que se llena al bajar, y el menú que pasa de
   semitransparente a sólido después de los primeros 40px.

   requestAnimationFrame: el evento scroll puede dispararse muchas veces por
   cuadro; así solo calculamos una vez por cuadro (lo que la pantalla dibuja).
   ========================================================================== */

const progreso = document.querySelector(".progreso");
let cuadroPedido = false;

function actualizarAlBajar() {
  cuadroPedido = false;
  const y = window.scrollY;
  const maximo = document.documentElement.scrollHeight - window.innerHeight;
  // scaleX en vez de width: transform no obliga al navegador a reacomodar la página
  if (progreso) progreso.style.transform = `scaleX(${maximo > 0 ? Math.min(1, y / maximo) : 0})`;
  encabezado?.classList.toggle("encabezado--solido", y > 40);
}

function pedirCuadro() {
  if (cuadroPedido) return;
  cuadroPedido = true;
  requestAnimationFrame(actualizarAlBajar);
}

window.addEventListener("scroll", pedirCuadro, { passive: true });
window.addEventListener("resize", pedirCuadro);
actualizarAlBajar();
