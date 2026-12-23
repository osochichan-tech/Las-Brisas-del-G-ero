// =============================================================================
// pinturas — Qué pintura le toca a cada platillo en el plano de las mesas, en la
// cocina y en la barra. Son las mismas de la carta, con la misma regla: ver
// js/pinturas.js en la página.
//
// Son adornos, no fotos: lo que dicen siempre va también escrito a un lado.
// Son funciones puras (reciben datos, regresan datos): ver pinturas.spec.
// =============================================================================
import { enPartes } from "./comanda";
import { partesEn, type Comanda } from "./tablero";

// En el orden en que están acomodadas en la imagen: seis por renglón (ver Pintura)
export const PINTURAS = [
  "entradas", "cocteles", "aguachiles", "tacos", "camarones", "pulpos",
  "salmon", "mojarras", "filetes", "atun", "arroz", "caldos",
  "cremas", "alambres", "carnes", "parrilladas", "infantil", "postres",
  "aguas", "refrescos", "malteadas", "micheladas", "cerveza", "cafe",
  "cubetazo", "giorgie", "platos", "cubiertos", "timbre", "cuenta",
  "horchata", "limonada", "naranjada", "agua", "clamato", "capuchino",
  "malteada-chocolate", "malteada-vainilla", "torre",
] as const;
export type NombrePintura = (typeof PINTURAS)[number];
type Tabla<T> = Partial<Record<NombrePintura, T>>;

// En estas secciones hay de todo, y su pintura retrata una sola cosa: con unos ostiones junto a
// "Empanada de camarón", alguien los serviría. Aquí se anota a qué platillos sí les queda.
const RETRATA: Tabla<string[]> = {
  entradas: ["Ostiones en su concha"],
  cremas: ["Almeja"],
  cocteles: ["Camarón", "Campechano", "Vuelve a la vida", "A la marinera", "A la maggie", "A las brisas"],
  tacos: ["Camarón", "Camarón con tocino", "Don Ernesto", "Rosy"],
  caldos: ["Combinado", "Sopa de mariscos", "Cazuela de mariscos"],
  arroz: ["Marinero", "Paella"],
  carnes: ["Arrachera", "Rib Eye", "New York", "T-bone", "Picaña"],
  parrilladas: ["Tierra y mar"],
  postres: ["Flan napolitano"],
};

// A los demás les toca la de lo primero que dice su nombre…
const INGREDIENTES: Record<string, NombrePintura> = {
  torre: "torre", camaron: "camarones", pulpo: "pulpos", pescado: "filetes", ostion: "entradas", atun: "atun", salmon: "salmon",
};

// …y a las bebidas, la de su sabor
const SABORES: Tabla<Record<string, NombrePintura>> = {
  aguas: { horchata: "horchata", limon: "limonada", pepino: "limonada", naranja: "naranjada", natural: "agua" },
  micheladas: { clamato: "clamato" },
  malteadas: { fresa: "malteadas", chocolate: "malteada-chocolate", vainilla: "malteada-vainilla" },
  cafe: { capuchino: "capuchino" },
};

const sinAcentos = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** "Menú infantil · Pescaditos fritos" → "infantil" */
export function pinturaDe(nombre: string): NombrePintura {
  const palabras = sinAcentos(nombre.split(" · ")[0]).split(" ");
  const seccion = PINTURAS.find((p) => palabras.includes(p));
  const [, platillo] = enPartes(nombre);
  const sabores = seccion && SABORES[seccion];
  if (seccion && !sabores && (RETRATA[seccion]?.includes(platillo) ?? true)) return seccion;

  const buscado = sinAcentos(platillo);
  const dichas = Object.entries(sabores ?? INGREDIENTES)
    .filter(([palabra]) => buscado.includes(palabra))
    .sort(([a], [b]) => buscado.indexOf(a) - buscado.indexOf(b));
  if (dichas.length > 0) return dichas[0][1];
  return sabores ? seccion : "platos";
}

/** Lo que ya está sobre la mesa. En orden de llegada: si traen algo más, lo de antes no se mueve de lugar. */
export function loServido(comandas: Comanda[]): NombrePintura[] {
  const platillos = partesEn(comandas, "entregado").flatMap(({ de }) => de.lineas);
  return [...new Set(platillos.map((l) => pinturaDe(l.name)))].slice(0, 3);
}
