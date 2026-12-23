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

// En estas secciones hay de todo, y su pintura retrata una sola cosa: con unos ostiones
// arriba de "Empanada de camarón", alguien los buscaría en su plato. Aquí se anota a
// qué platillos sí les queda.
const RETRATA = {
  "entradas": ["Ostiones en su concha"],
  "cremas": ["Almeja"],
  "cocteles": ["Camarón", "Campechano", "Vuelve a la vida", "A la marinera", "A la maggie", "A las brisas"],
  "tacos": ["Camarón", "Camarón con tocino", "Don Ernesto", "Rosy"],
  "caldos": ["Combinado", "Sopa de mariscos", "Cazuela de mariscos"],
  "arroz-y-o-espagueti": ["Marinero", "Paella"],
  "carnes": ["Arrachera", "Rib Eye", "New York", "T-bone", "Picaña"],
  "parrilladas": ["Tierra y mar"],
  "postres": ["Flan napolitano"],
};

// A los demás les toca la de lo primero que dice su nombre (se compara sin acentos)…
const INGREDIENTES = {
  camaron: "camarones", pulpo: "pulpos", pescado: "filetes",
  ostion: "entradas", atun: "atun", salmon: "salmon",
};

// …y a las bebidas, la de su sabor.
const SABORES = {
  "aguas": { horchata: "horchata", limon: "limonada", pepino: "limonada", naranja: "naranjada", natural: "agua" },
  "micheladas": { clamato: "clamato" },
  "malteadas": { fresa: "malteadas", chocolate: "malteada-chocolate", vainilla: "malteada-vainilla" },
  "cafe": { capuchino: "capuchino" },
};

// [ancho, alto] en pixeles de la página. El archivo es 3.4 veces más grande, para
// que se vea nítido en celulares y en la hoja del platillo.
export const MEDIDAS = {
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
  // Estas no son secciones: salen en la hoja de un platillo (ver cualPintura)
  "horchata": [84, 107],
  "limonada": [90, 105],
  "naranjada": [89, 104],
  "agua": [34, 108],
  "clamato": [86, 108],
  "malteada-chocolate": [45, 108],
  "malteada-vainilla": [50, 108],
  "capuchino": [109, 81],
  "platos": [99, 84],
};

const sinAcentos = (texto) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** La pintura que le toca a un platillo, sin dar a entender que lleva algo que no lleva. */
export function cualPintura(platillo, categoria) {
  const sabores = SABORES[categoria.id];
  const leQueda = RETRATA[categoria.id]?.includes(platillo.nombre) ?? true;
  if (leQueda && !sabores) return categoria.id;

  const nombre = sinAcentos(platillo.nombre);
  const dichas = Object.entries(sabores ?? INGREDIENTES)
    .filter(([palabra]) => nombre.includes(palabra))
    .sort(([a], [b]) => nombre.indexOf(a) - nombre.indexOf(b));
  if (dichas.length > 0) return dichas[0][1];
  return sabores ? categoria.id : "platos";
}

/** La pintura para la hoja de un platillo. */
export function pinturaParaHoja(platillo, categoria) {
  return pinturaDe(cualPintura(platillo, categoria));
}

/** Un <img> con esa pintura (casi siempre, el id de una sección), o null si no hay. */
export function pinturaDe(cual, clase) {
  const medidas = MEDIDAS[cual];
  if (!medidas) return null;
  const imagen = crear("img", clase);
  imagen.loading = "lazy";              // se pide hasta que está por verse
  imagen.alt = "";
  [imagen.width, imagen.height] = medidas;   // con ancho y alto, el lugar ya está apartado
  imagen.src = `assets/img/pinturas/${cual}.webp`;
  return imagen;
}
