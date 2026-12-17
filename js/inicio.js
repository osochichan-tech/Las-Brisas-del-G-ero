/* =============================================================
   inicio.js — Lo dinámico de la página de inicio

   Traído del prototipo en Floot y adaptado a este sitio sin React:
     1. Portada: burbujas, luz que sigue al mouse y foto con parallax.
     2. Números que cuentan desde 0 (4.3 y 378).
     3. Cinta de palabras que se desliza.
     4. Tarjetas de "Lo más pedido" que se inclinan con el mouse.
     5. "+ Agregar": el platillo entra al pedido de verdad.
     6. Buffet que se abre como un portal al bajar.
     7. Corrientes de luz que se dibujan al bajar (idea del video de TikTok).

   Regla de todo el archivo: si la persona pidió "reducir movimiento"
   en su sistema, nada se mueve; solo aparece (ver dinamica.css).
   ============================================================= */

import { cargarCarta } from "./datos-carta.js";
import { claveDe, nombreDe, cargarPedido, guardarPedido, agregar, resumenCuenta } from "./pedido.js";

const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// Inclinar tarjetas o mover la luz solo tiene sentido con un mouse
const conMouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

const portada = document.querySelector(".portada");
const fotoPortada = document.querySelector(".portada__foto");
const buffet = document.querySelector(".buffet");
const corrientes = document.querySelector(".corrientes");


/* ---------- 1. Portada ---------- */

// Burbujas: 14 círculos con tamaño, lugar y velocidad distintos.
// Los números salen de multiplicar el índice: se ven "al azar" pero
// son siempre iguales, así la portada no cambia en cada visita.
function crearBurbujas() {
  const caja = document.querySelector(".burbujas");
  if (!caja || quieto) return;
  for (let i = 0; i < 14; i++) {
    const burbuja = document.createElement("span");
    burbuja.style.setProperty("--tamano", `${6 + ((i * 7) % 18)}px`);
    burbuja.style.setProperty("--x", `${40 + ((i * 37) % 58)}%`);
    burbuja.style.setProperty("--duracion", `${9 + ((i * 3) % 8)}s`);
    burbuja.style.setProperty("--retraso", `${i * -1.3}s`);   // negativo: ya van subiendo al cargar
    caja.append(burbuja);
  }
}

// Luz dorada que sigue al mouse: solo guardamos la posición en dos
// variables CSS; el degradado de .foco-portada hace el dibujo.
function seguirMouse() {
  if (!portada || quieto || !conMouse) return;
  portada.addEventListener("mousemove", (evento) => {
    const caja = portada.getBoundingClientRect();
    portada.style.setProperty("--mx", `${evento.clientX - caja.left}px`);
    portada.style.setProperty("--my", `${evento.clientY - caja.top}px`);
  });
}


/* ---------- Todo lo que depende del scroll, una vez por cuadro ---------- */

let cuadroPedido = false;

function alBajar() {
  cuadroPedido = false;
  const y = window.scrollY;
  const altoVentana = window.innerHeight;

  // Parallax: la foto baja a 35% de la velocidad de la página, así parece
  // que está más lejos. Solo mientras la portada se ve.
  if (fotoPortada && y < portada.offsetHeight) {
    fotoPortada.style.transform = `translateY(${y * 0.35}px) scale(1.04)`;
  }

  // Corrientes de luz: se dibujan mientras su sección sube de abajo de la
  // pantalla hasta el 40% de arriba (--trazo de 0 a 1; el CSS hace el resto)
  if (corrientes) {
    const arriba = corrientes.getBoundingClientRect().top;
    const trazo = Math.min(1, Math.max(0, (altoVentana - arriba) / (altoVentana * 0.6)));
    corrientes.style.setProperty("--trazo", trazo.toFixed(3));
  }

  // Portal: t va de 0 (el buffet apenas asoma abajo) a 1 (ya subió 3/4 de
  // pantalla). Con t abrimos el círculo de 8% a 100% y giramos el remolino.
  if (buffet) {
    const arriba = buffet.getBoundingClientRect().top;
    const t = Math.min(1, Math.max(0, (altoVentana - arriba) / (altoVentana * 0.75)));
    buffet.style.setProperty("--portal", `${8 + t * 92}%`);
    buffet.style.setProperty("--giro", `${(1 - t) * -90}deg`);
  }
}

function pedirCuadro() {
  if (cuadroPedido) return;
  cuadroPedido = true;
  requestAnimationFrame(alBajar);
}

if (!quieto) {
  buffet?.classList.add("buffet--portal");
  window.addEventListener("scroll", pedirCuadro, { passive: true });
  window.addEventListener("resize", pedirCuadro);
  alBajar();
}


/* ---------- 2. Números que cuentan ----------
   El HTML ya trae el número final (4.3, 378): sin JavaScript o con
   "reducir movimiento" se ve tal cual. Al aparecer en pantalla, cuenta
   desde 0 en 1.4 s, rápido al inicio y suave al final. */

function contar(elemento) {
  const final = Number(elemento.dataset.contar);
  const decimales = Number(elemento.dataset.decimales || 0);
  const inicio = performance.now();
  const duracion = 1400;
  const paso = (ahora) => {
    const t = Math.min(1, (ahora - inicio) / duracion);
    const suave = 1 - Math.pow(1 - t, 3);   // "ease-out cúbico"
    elemento.textContent = (final * suave).toFixed(decimales);
    if (t < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

function prepararContadores() {
  if (quieto || !("IntersectionObserver" in window)) return;
  const observador = new IntersectionObserver((entradas) => {
    for (const entrada of entradas) {
      if (!entrada.isIntersecting) continue;
      observador.unobserve(entrada.target);
      contar(entrada.target);
    }
  });
  for (const numero of document.querySelectorAll("[data-contar]")) {
    numero.textContent = (0).toFixed(Number(numero.dataset.decimales || 0));
    observador.observe(numero);
  }
}


/* ---------- 3. Cinta de palabras ----------
   El HTML trae las palabras una vez; aquí las copiamos 3 veces más.
   La animación mueve la pista -50%: justo la mitad, así al terminar
   queda igual que al empezar y la vuelta no se nota. */

function prepararCinta() {
  const pista = document.querySelector(".cinta__pista");
  if (!pista) return;
  const originales = [...pista.children];
  for (let i = 0; i < 3; i++) {
    for (const palabra of originales) pista.append(palabra.cloneNode(true));
  }
}


/* ---------- 4. Tarjetas que se inclinan ---------- */

function inclinarTarjetas() {
  if (quieto || !conMouse) return;
  for (const tarjeta of document.querySelectorAll(".platillo")) {
    tarjeta.addEventListener("mousemove", (evento) => {
      const caja = tarjeta.getBoundingClientRect();
      const x = (evento.clientX - caja.left) / caja.width;   // 0 a 1
      const y = (evento.clientY - caja.top) / caja.height;
      tarjeta.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
      tarjeta.style.setProperty("--ry", `${(x - 0.5) * 12}deg`);
      tarjeta.style.setProperty("--gx", `${x * 100}%`);
      tarjeta.style.setProperty("--gy", `${y * 100}%`);
    });
    tarjeta.addEventListener("mouseleave", () => {
      tarjeta.style.setProperty("--rx", "0deg");
      tarjeta.style.setProperty("--ry", "0deg");
    });
  }
}


/* ---------- 5. "+ Agregar" y la barra del pedido ----------
   Usa las mismas funciones que la carta (pedido.js) y busca el platillo en
   los mismos datos (Supabase o el respaldo), así la línea queda igual que
   si se hubiera agregado desde la carta: misma clave, nombre y precio. */

const barra = document.querySelector("[data-barra-pedido]");
const barraCuenta = document.querySelector("[data-barra-cuenta]");
const anuncio = document.querySelector("[data-anuncio-pedido]");
let cartaLista = null;   // la promesa de la carta: se pide una sola vez, al primer toque

function dibujarBarra(pedido) {
  barra.hidden = pedido.lineas.length === 0;
  document.body.classList.toggle("con-pedido", !barra.hidden);
  barraCuenta.textContent = resumenCuenta(pedido);
}

async function agregarFavorito(boton) {
  const { categoria: idCategoria, platillo: nombrePlatillo, tamano } = boton.dataset;
  cartaLista ??= cargarCarta();
  const carta = await cartaLista;
  const categoria = carta.categorias.find((c) => c.id === idCategoria);
  const platillo = categoria?.platillos.find((p) => p.nombre === nombrePlatillo);
  if (!platillo) return;   // el dueño lo quitó de la carta: no hay nada que agregar

  const indice = tamano ? categoria.tamanos.indexOf(tamano) : 0;
  const linea = {
    clave: claveDe(platillo, tamano || null, categoria),
    nombre: nombreDe(platillo, categoria),
    tamano: tamano || null,
    precio: platillo.precios[indice],
  };
  const pedido = agregar(cargarPedido(), linea);
  guardarPedido(pedido);
  dibujarBarra(pedido);

  // "✓ Agregado" dorado un momento, como el "+" de la carta
  const texto = boton.querySelector("[data-texto]");
  boton.classList.add("boton--agregado");
  texto.textContent = "✓ Agregado";
  anuncio.textContent = `Se agregó ${boton.dataset.nombre} a tu pedido`;
  clearTimeout(boton._volver);
  boton._volver = setTimeout(() => {
    boton.classList.remove("boton--agregado");
    texto.textContent = "+ Agregar";
  }, 1600);
}

function prepararPedido() {
  if (!barra) return;
  dibujarBarra(cargarPedido());
  // La barra lleva a la carta con "Tu pedido" abierto (ver pedido-vista.js)
  barra.addEventListener("click", () => { location.href = "carta.html#pedido"; });
  for (const boton of document.querySelectorAll("[data-agregar-favorito]")) {
    boton.addEventListener("click", () => agregarFavorito(boton));
  }
}


crearBurbujas();
seguirMouse();
prepararContadores();
prepararCinta();
inclinarTarjetas();
prepararPedido();
