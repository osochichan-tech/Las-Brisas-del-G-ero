// =============================================================================
// opciones — Platillos que dan a escoger ("Tostada de pulpo a la diabla o a las
// brisas" es UN renglón de la carta, pero dos platillos en la cocina).
//
// Es la misma lógica que js/opciones.js en la página, donde está explicada paso
// por paso. Las dos tienen que separar igual: si cambias una, cambia la otra.
// =============================================================================

type Platillo = { nombre: string; detalle: string | null };
type Opciones = { titulo: string; opciones: { texto: string; nombre: string }[] };

const HAY_O = /\s+o\s+/i;
const SEPARADOR = /,\s+|\s+o\s+/i;
const PREPARACION = /^(a la|a las|a los|al)\s/i;

const conMayuscula = (texto: string) => texto[0].toUpperCase() + texto.slice(1);

/** { titulo, opciones: [{ texto, nombre }] }, o null si no hay nada que escoger. */
export function opcionesDe(platillo: Platillo, categoria: { nombre: string }): Opciones | null {
  if (HAY_O.test(platillo.nombre)) return separarNombre(platillo.nombre, categoria);

  if (platillo.detalle && HAY_O.test(platillo.detalle)) {
    const opciones = platillo.detalle
      .split(SEPARADOR)
      .map((parte) => ({ texto: conMayuscula(parte), nombre: `${platillo.nombre}: ${parte}` }));
    return { titulo: platillo.nombre, opciones };
  }
  return null;
}

function separarNombre(nombre: string, categoria: { nombre: string }): Opciones {
  const partes = nombre.split(SEPARADOR);
  const comun = loQueComparten(partes);
  partes[0] = partes[0].slice(comun.length);

  return {
    titulo: comun.replace(/(\s+(de|con))?\s*$/i, "") || categoria.nombre,
    opciones: partes.map((parte) => ({
      texto: conMayuscula(parte),
      nombre: comun ? comun + parte : conMayuscula(parte),
    })),
  };
}

// "Tostada de pulpo a la diabla" → "Tostada de pulpo "
function loQueComparten([primera, ...demas]: string[]): string {
  if (PREPARACION.test(primera)) return "";
  const corte = demas.some((parte) => PREPARACION.test(parte))
    ? primera.search(/\s(a la|a las|a los|al)\s/i)
    : finDelUltimo(primera, /\s(de|con)(?=\s)/gi);
  return corte === -1 ? "" : primera.slice(0, corte + 1);
}

function finDelUltimo(texto: string, patron: RegExp): number {
  const ultimo = [...texto.matchAll(patron)].at(-1);
  return ultimo ? ultimo.index + ultimo[0].length : -1;
}
