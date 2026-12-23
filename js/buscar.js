/* =============================================================
   buscar.js — Las reglas del buscador de la carta (sin tocar la página)

   Igual que pedido.js: funciones puras. Reciben datos y regresan
   datos; carta.js solo dibuja lo que aquí se decide.

   La idea: la gente busca como habla. Escribe "camarones" sin acento
   y con "es" al final, y espera encontrar "Camarón".
   ============================================================= */

/** Minúsculas y sin acentos: "Camarón" → "camaron".
 *  NFD separa cada letra de su acento ("ó" → "o" + "´") y luego se borran los
 *  acentos, que en Unicode van del 0300 al 036f. La "ñ" queda como "n". */
export function normalizar(texto) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// Salen en casi todos los nombres: buscarlas no ayuda a encontrar nada
const DE_RELLENO = new Set(["a", "al", "la", "las", "el", "los", "de", "del", "con", "y", "o", "en", "un", "una"]);

/** Separa la búsqueda en palabras: "Pulpos a la diabla" → ["pulpo", "diabla"].
 *  Quita el plural (los nombres en singular siguen estando adentro). */
export function palabrasDe(busqueda) {
  const todas = normalizar(busqueda).split(/\s+/).filter(Boolean);
  const importantes = todas.filter((p) => !DE_RELLENO.has(p));
  const usar = importantes.length ? importantes : todas;
  return usar.map((p) => (p.length > 4 ? p.replace(/([^aeiou])es$|s$/, "$1") : p));
}

/** ¿El texto tiene TODAS las palabras? No importa el orden. */
export function coincide(texto, palabras) {
  const plano = normalizar(texto);
  return palabras.every((p) => plano.includes(p));
}

/** Parte el nombre en pedazos para pintar lo encontrado:
 *  "Empanada de camarón" → [{texto:"Empanada de ", marca:false}, {texto:"camarón", marca:true}] */
export function resaltar(nombre, palabras) {
  // NFC junta cada letra con su acento: así "ó" cuenta como una sola letra y las
  // posiciones del texto normalizado son las mismas que las del original
  const original = nombre.normalize("NFC");
  const plano = normalizar(original);
  const marcadas = new Array(original.length).fill(false);
  for (const palabra of palabras) {
    for (let i = plano.indexOf(palabra); i !== -1; i = plano.indexOf(palabra, i + 1)) {
      marcadas.fill(true, i, i + palabra.length);
    }
  }
  const partes = [];
  for (let i = 0; i < original.length; i++) {
    const ultima = partes.at(-1);
    if (ultima && ultima.marca === marcadas[i]) ultima.texto += original[i];
    else partes.push({ texto: original[i], marca: marcadas[i] });
  }
  return partes;
}

/** La carta con solo lo que coincide. Se busca en el nombre, el detalle y también
 *  en la categoría y el grupo: "mojarra" trae "A la diabla" de Mojarras. */
export function filtrarCarta(carta, busqueda) {
  const palabras = palabrasDe(busqueda);
  if (!palabras.length) return carta.categorias;

  const nombreGrupo = new Map(carta.grupos.map((g) => [g.id, g.nombre]));
  const resultado = [];
  for (const categoria of carta.categorias) {
    const lugar = `${nombreGrupo.get(categoria.grupo) ?? ""} ${categoria.nombre}`;
    const platillos = categoria.platillos.filter((p) => coincide(`${lugar} ${p.nombre} ${p.detalle ?? ""}`, palabras));
    if (platillos.length) resultado.push({ ...categoria, platillos });
  }
  return resultado;
}
