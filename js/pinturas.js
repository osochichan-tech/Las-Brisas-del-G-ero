/* =============================================================
   pinturas.js — La pintura de cada sección de la carta

   Son del mismo estilo que el mural de la portada (óleo, hechas con IA y
   recortadas por nosotros). Son dibujos de adorno, no fotos de los platillos:
   por eso van con alt="" y el lector de pantalla se las salta.

   Cada archivo se llama igual que el id de su sección y mide lo que se ve
   bien junto a su cinta: un pescado es ancho y bajito, una botella es alta y
   delgada, pero todos "pesan" lo mismo a la vista. Una sección nueva sin
   pintura se ve bien igual, solo con su cinta.
   ============================================================= */

import { crear } from "./crear.js";

// En estas secciones hay de todo, y su pintura retrata una sola cosa: unos ostiones
// arriba de "Empanada de camarón" harían creer que la empanada lleva ostiones. Aquí se
// anota a qué platillos sí les queda; en la hoja de los demás sale una pila de platos.
const SOLO_PARA = {
  "entradas": ["Ostiones en su concha"],
  "carnes": ["Arrachera", "Rib Eye", "New York", "T-bone", "Picaña"],
  "postres": ["Flan napolitano"],
};

// [ancho, alto] en pixeles de la página. El archivo es 3.4 veces más grande, para
// que se vea nítido en celulares y en la hoja del platillo.
const MEDIDAS = {
  "entradas": [138, 67],
  "cremas": [113, 77],
  "aguachiles-rojo-y-verde": [128, 85],
  "cocteles": [81, 108],
  "camarones": [150, 70],
  "pulpos": [113, 80],
  "salmon": [150, 58],
  "mojarras": [136, 73],
  "atun": [150, 64],
  "filetes": [135, 75],
  "tacos": [118, 79],
  "caldos": [112, 80],
  "arroz-y-o-espagueti": [129, 71],
  "carnes": [124, 76],
  "alambres": [138, 96],
  "parrilladas": [114, 85],
  "menu-infantil": [116, 47],
  "giorgie-especial": [129, 71],
  "cubetazo": [86, 108],
  "postres": [119, 73],
  "aguas": [89, 105],
  "refrescos": [57, 108],
  "cerveza": [31, 108],
  "micheladas": [94, 98],
  "malteadas": [54, 108],
  "cafe": [98, 93],
  "platos": [99, 84],         // no es una sección: ver SOLO_PARA
};

/** La pintura para la hoja de un platillo: la de su sección, si es de lo mismo. */
export function pinturaParaHoja(platillo, categoria) {
  const leQueda = SOLO_PARA[categoria.id]?.includes(platillo.nombre) ?? true;
  return pinturaDe(leQueda ? categoria.id : "platos");
}

/** Un <img> con la pintura de la sección, o null si no tiene. */
export function pinturaDe(idCategoria, clase) {
  const medidas = MEDIDAS[idCategoria];
  if (!medidas) return null;
  const imagen = crear("img", clase);
  imagen.loading = "lazy";              // se pide hasta que está por verse
  imagen.alt = "";
  [imagen.width, imagen.height] = medidas;   // con ancho y alto, el lugar ya está apartado
  imagen.src = `assets/img/pinturas/${idCategoria}.webp`;
  return imagen;
}
