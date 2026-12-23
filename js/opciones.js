/* =============================================================
   opciones.js — Platillos que dan a escoger

   La carta impresa ahorra espacio: "Tostada de pulpo a la diabla o a las
   brisas" es UN renglón, pero en la cocina son dos platillos distintos.
   Aquí se separa el renglón en sus opciones, para preguntar cuál.

   No hay que capturar nada aparte: basta escribir el platillo como en la
   carta, con comas y una "o" antes de la última opción. Función pura:
   recibe el platillo y regresa datos (se prueba en opciones-logica.mjs).

   OJO: Floot tiene su copia (helpers/opciones.tsx) para revisar que la
   opción de un pedido exista. Si cambias algo aquí, cámbialo también allá.
   ============================================================= */

const HAY_O = /\s+o\s+/i;             // "… o …"; sin ella es una lista de lo que lleva
const SEPARADOR = /,\s+|\s+o\s+/i;    // "a, b o c" → a | b | c
const PREPARACION = /^(a la|a las|a los|al)\s/i;   // "a la diabla", "al mojo"

const conMayuscula = (texto) => texto[0].toUpperCase() + texto.slice(1);

/** Regresa { titulo, opciones: [{ texto, nombre }] }, o null si no hay nada que escoger.
 *    texto:  lo que se lee en el botón   → "A las brisas"
 *    nombre: el platillo ya completo     → "Tostada de pulpo a las brisas" */
export function opcionesDe(platillo, categoria) {
  if (HAY_O.test(platillo.nombre)) return separarNombre(platillo.nombre, categoria);

  // "Crepas" con el detalle "Nutella, fresa o zarzamora"
  if (HAY_O.test(platillo.detalle ?? "")) {
    const opciones = platillo.detalle.split(SEPARADOR)
      .map((parte) => ({ texto: conMayuscula(parte), nombre: `${platillo.nombre}: ${parte}` }));
    return { titulo: platillo.nombre, opciones };
  }
  return null;
}

/** Las opciones que se entienden solas: ["A la diabla", "A las brisas"]. La carta las escribe
 *  una por renglón y las junta con una llave, como la impresa. Si al partirlas quedarían
 *  cojas ("Calamar", de "Tostada de calamar o camarón"), regresa [] y se dejan como están. */
export function opcionesEnLlave(platillo, categoria) {
  const opciones = opcionesDe(platillo, categoria)?.opciones ?? [];
  return opciones.every(({ texto, nombre }) => texto === nombre) ? opciones.map(({ texto }) => texto) : [];
}

function separarNombre(nombre, categoria) {
  const partes = nombre.split(SEPARADOR);
  const comun = loQueComparten(partes);
  partes[0] = partes[0].slice(comun.length);

  return {
    // "Tostada de " → "Tostada". Si no comparten nada, manda la categoría: "Camarones"
    titulo: comun.replace(/(\s+(de|con))?\s*$/i, "") || categoria.nombre,
    opciones: partes.map((parte) => ({
      texto: conMayuscula(parte),
      nombre: comun ? comun + parte : conMayuscula(parte),
    })),
  };
}

// La primera parte trae pegado lo que todas comparten: "Tostada de pulpo a la diabla".
// Hay que encontrar dónde termina eso y dónde empieza la opción.
function loQueComparten([primera, ...demas]) {
  if (PREPARACION.test(primera)) return "";          // "A la diabla": ya es una opción completa
  const corte = demas.some((parte) => PREPARACION.test(parte))
    ? primera.search(/\s(a la|a las|a los|al)\s/i)   // cambia la preparación: "Tostada de pulpo | a la diabla"
    : finDelUltimo(primera, /\s(de|con)(?=\s)/gi);   // cambia el ingrediente: "Tostada de | calamar"
  return corte === -1 ? "" : primera.slice(0, corte + 1);
}

function finDelUltimo(texto, patron) {
  const ultimo = [...texto.matchAll(patron)].at(-1);
  return ultimo ? ultimo.index + ultimo[0].length : -1;
}
