// =============================================================================
// estaciones — Quién prepara cada platillo: la cocina, la barra o las dos.
//
// En los dos locales, los cócteles y la Torre de mariscos salen de la barra. Así
// cada quien ve en su pantalla nada más lo suyo, y el mesero sabe a dónde ir.
// Son funciones puras (reciben datos, regresan datos): ver estaciones.spec.
// =============================================================================

export const ESTACIONES = ["cocina", "barra"] as const;
export type Estacion = (typeof ESTACIONES)[number];

// Por sección de la carta. Lo que no está anotado aquí es de la cocina.
const SECCIONES: Record<string, readonly Estacion[]> = {
  Cócteles: ["barra"],
  // Las bebidas: falta que lo confirmen en el restaurante
  Aguas: ["barra"],
  Refrescos: ["barra"],
  Cerveza: ["barra"],
  Micheladas: ["barra"],
  Malteadas: ["barra"],
  Café: ["barra"],
  // Estos paquetes llevan de las dos: cervezas o cócteles, pero también caldos y filetes
  Cubetazo: ESTACIONES,
  "Giorgie Especial": ESTACIONES,
};

// Los que no salen de donde sale el resto de su sección
const PLATILLOS: Record<string, readonly Estacion[]> = { "Torre de mariscos": ["barra"] };

/** "Cócteles · Camarón" → ["barra"] */
export function estacionesDe(nombre: string): readonly Estacion[] {
  const [seccion, platillo] = nombre.split(" · ");
  return PLATILLOS[platillo] ?? SECCIONES[seccion] ?? ["cocina"];
}

/** Las que tienen algo que preparar en estos renglones. */
export const lasDe = (lineas: { name: string }[]): Estacion[] =>
  ESTACIONES.filter((estacion) => lineas.some((l) => estacionesDe(l.name).includes(estacion)));

/** Para leerse después de "en" o de "a": "la barra", "cocina y barra". */
export const lugar = (estaciones: Estacion[]) => (estaciones.length > 1 ? "cocina y barra" : `la ${estaciones[0]}`);
