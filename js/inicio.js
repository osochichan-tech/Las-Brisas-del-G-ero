/* =============================================================
   inicio.js — Lo dinámico de la página de inicio

   Traído del prototipo en Floot y adaptado a este sitio sin React:
     1. Portada: burbujas, luz que sigue al mouse y foto con parallax.
     2. Números que cuentan desde 0 (4.3 y 378).
     3. Cinta de palabras que se desliza.
     4. La mesa de "Lo más destacado" se inclina con el mouse (efecto 3D).
     5. "+ Agregar": el platillo entra al pedido de verdad.
     6. Buffet que se abre como un portal al bajar.
     7. Corrientes de luz que se dibujan al bajar (idea del video de TikTok).
     8. "Lo más destacado": unas manos traen el plato a la mesa (idea del video).

   Regla de todo el archivo: si la persona pidió "reducir movimiento"
   en su sistema, nada se mueve; solo aparece (ver dinamica.css).
   ============================================================= */

import { cargarCarta } from "./datos-carta.js";
import { claveDe, nombreDe, cargarPedido, guardarPedido, agregar, resumenCuenta } from "./pedido.js";
import { quieto, conMouse, crearBurbujas, seguirMouse, alBajar, prepararParallax, prepararCorrientes } from "./efectos.js";

const buffet = document.querySelector(".buffet");


/* ---------- 1. Portada y 7. corrientes: ver efectos.js ---------- */


/* ---------- 6. Buffet que se abre como portal ----------
   t va de 0 (el buffet apenas asoma abajo) a 1 (ya subió 3/4 de
   pantalla). Con t abrimos el círculo de 8% a 100% y giramos el remolino. */
function prepararPortal() {
  if (!buffet || quieto) return;
  buffet.classList.add("buffet--portal");
  alBajar((y, altoVentana) => {
    const arriba = buffet.getBoundingClientRect().top;
    const t = Math.min(1, Math.max(0, (altoVentana - arriba) / (altoVentana * 0.75)));
    buffet.style.setProperty("--portal", `${8 + t * 92}%`);
    buffet.style.setProperty("--giro", `${(1 - t) * -90}deg`);
  });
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


/* ---------- 4. Tarjetas que se inclinan ----------
   Solo con mouse (en el celular no hay "encima") y sin "reducir
   movimiento". --rx/--ry giran la tarjeta; --mx/--my (de -0.5 a 0.5)
   mueven la foto al revés para que parezca que está más al fondo. */

function inclinarTarjetas() {
  if (quieto || !conMouse) return;
  for (const tarjeta of document.querySelectorAll("[data-inclinar]")) {
    tarjeta.addEventListener("mousemove", (evento) => {
      const caja = tarjeta.getBoundingClientRect();
      const x = (evento.clientX - caja.left) / caja.width;   // 0 a 1
      const y = (evento.clientY - caja.top) / caja.height;
      tarjeta.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
      tarjeta.style.setProperty("--ry", `${(x - 0.5) * 12}deg`);
      tarjeta.style.setProperty("--gx", `${x * 100}%`);
      tarjeta.style.setProperty("--gy", `${y * 100}%`);
      tarjeta.style.setProperty("--mx", (x - 0.5).toFixed(3));
      tarjeta.style.setProperty("--my", (y - 0.5).toFixed(3));
    });
    tarjeta.addEventListener("mouseleave", () => {
      for (const variable of ["--rx", "--ry"]) tarjeta.style.setProperty(variable, "0deg");
      for (const variable of ["--mx", "--my"]) tarjeta.style.setProperty(variable, "0");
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


/* ---------- 8. Servir a la mesa ----------
   Los platos se mueven solo con clases (ver servir.css): aquí únicamente
   decidimos CUÁL está servido. Al llegar a la sección, la mesa empieza
   vacía y el mesero trae la torre. Con mouse basta pasar encima de un
   platillo de la lista (como en el video); con el dedo, tocarlo. */

function prepararServir() {
  const servir = document.querySelector("[data-servir]");
  if (!servir) return;
  const platos = [...servir.querySelectorAll("[data-plato]")];
  const botones = [...servir.querySelectorAll("[data-elegir]")];
  let elegido = botones.find((b) => b.getAttribute("aria-pressed") === "true").dataset.elegir;

  function servirPlato(nombre) {
    elegido = nombre;
    for (const plato of platos) plato.classList.toggle("servir__plato--activo", plato.dataset.plato === nombre);
    for (const boton of botones) boton.setAttribute("aria-pressed", String(boton.dataset.elegir === nombre));
  }

  for (const boton of botones) {
    boton.addEventListener("click", () => servirPlato(boton.dataset.elegir));
    if (conMouse) boton.addEventListener("mouseenter", () => servirPlato(boton.dataset.elegir));
  }

  // La entrada: sin "reducir movimiento", la mesa espera vacía hasta que se ve
  if (quieto || !("IntersectionObserver" in window)) return;
  for (const plato of platos) plato.classList.remove("servir__plato--activo");
  const observador = new IntersectionObserver(([entrada]) => {
    if (!entrada.isIntersecting) return;
    observador.disconnect();
    servirPlato(elegido);
  }, { threshold: 0.4 });
  observador.observe(servir.querySelector(".servir__mesa"));
}


crearBurbujas();
seguirMouse();
prepararParallax();
prepararCorrientes();
prepararPortal();
prepararContadores();
prepararCinta();
inclinarTarjetas();
prepararPedido();
prepararServir();
