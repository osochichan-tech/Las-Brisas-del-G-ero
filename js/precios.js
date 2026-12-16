/* ==========================================================================
   precios.js — Revisa lo que el dueño escribió en los campos de precio
   --------------------------------------------------------------------------
   Es una función "pura": recibe textos y regresa un resultado, sin tocar
   la página ni la red. Por eso es fácil de probar y la pueden usar tanto
   "editar precios" como "agregar platillo".

   ¿Para qué revisar aquí si la base de datos también revisa?
   La base de datos es la última defensa (nadie se la salta). Revisar aquí
   primero le da al dueño un mensaje claro al instante, sin ir al servidor.
   ========================================================================== */

const PRECIO_MAXIMO = 99999;   // un precio más alto casi seguro es un error de dedo

/**
 * @param {string[]} textos  lo escrito en cada campo (uno por tamaño)
 * @returns {{ok: true, precios: number[]} | {ok: false, mensaje: string, indice: number}}
 *   indice: cuál campo tiene el problema (para marcarlo en rojo)
 */
export function validarPrecios(textos) {
  const limpios = textos.map((t) => t.trim());
  const llenos = limpios.filter((t) => t !== "");

  if (llenos.length === 0) {
    return { ok: false, mensaje: "Escribe el precio.", indice: 0 };
  }

  // Con varios tamaños se aceptan dos formas: todos llenos, o solo el
  // primero (un platillo de un solo precio). La base de datos sigue la
  // misma regla: 1 precio, o uno por tamaño.
  const soloElPrimero = limpios[0] !== "" && llenos.length === 1;
  if (llenos.length < limpios.length && !soloElPrimero) {
    return {
      ok: false,
      mensaje: "Llena todos los precios, o solo el primero si lleva un solo precio.",
      indice: limpios.findIndex((t) => t === ""),
    };
  }

  const precios = [];
  for (const [indice, texto] of limpios.entries()) {
    if (texto === "") continue;
    const problema = revisarUno(texto);
    if (problema) return { ok: false, mensaje: problema, indice };
    precios.push(Number(texto));
  }
  return { ok: true, precios };
}

// Regresa el mensaje del problema, o null si el texto es un precio válido
function revisarUno(texto) {
  // /^\d+$/ = solo dígitos, de principio a fin
  if (/^\d+$/.test(texto)) {
    const numero = Number(texto);
    if (numero === 0) return "El precio debe ser mayor a $0.";
    if (numero > PRECIO_MAXIMO) return "Ese precio es demasiado alto. Revisa que esté bien escrito.";
    return null;
  }
  // "85.50" o "85,50": la carta maneja pesos enteros
  if (/^\d+[.,]\d+$/.test(texto)) return "Escribe el precio en pesos, sin centavos (por ejemplo 85).";
  return "Escribe solo números, sin $ ni letras (por ejemplo 85).";
}
