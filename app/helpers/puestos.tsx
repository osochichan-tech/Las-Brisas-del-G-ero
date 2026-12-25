// =============================================================================
// puestos — Qué puede ver y qué puede tocar cada aparato del restaurante.
//
// El dueño entra con su cuenta y puede todo. Las demás tabletas y teléfonos están
// vinculados a un puesto y a una sucursal (ver aparatos): el de la cocina no
// cobra ni ve las ventas.
//
// Quien atiende la barra también atiende las mesas. Por eso Mesero y Barra pueden
// lo mismo, y solo cambia con qué pantalla abren: uno se trae en la mano y el otro
// se queda en la barra.
//
// Las mismas reglas las usan las pantallas, para no enseñar lo que no toca, y el
// servidor, que es quien de verdad cuida los datos.
// Son funciones puras (reciben datos, regresan datos): ver puestos.spec.
// =============================================================================
import type { Sucursal } from "./comanda";
import type { Accion } from "./tablero";

export const PUESTOS = { mesero: "Mesero", cocina: "Cocina", barra: "Barra" } as const;
export type Puesto = keyof typeof PUESTOS;

export type Aparato = { puesto: Puesto; sucursal: Sucursal };
export type Quien = "dueño" | Aparato;

export const PANTALLAS = {
  "/mesas": "Mesas",
  "/cocina": "Cocina",
  "/barra": "Barra",
  "/mesas/qr": "Códigos QR",
  "/aparatos": "Aparatos",
  "/admin": "Panel del dueño",
} as const;
export type Pantalla = keyof typeof PANTALLAS;

// La cocina también, por si ahí no hay tableta: entonces dicen ellos qué ya está
const DE_CADA_PUESTO: Record<Puesto, Pantalla[]> = {
  mesero: ["/mesas", "/barra", "/cocina"],
  cocina: ["/cocina"],
  barra: ["/barra", "/mesas", "/cocina"],
};

/** Las pantallas que le tocan. La primera es la suya. */
export const pantallasDe = (quien: Quien): Pantalla[] =>
  quien === "dueño" ? (Object.keys(PANTALLAS) as Pantalla[]) : DE_CADA_PUESTO[quien.puesto];

export const trabajaEn = (quien: Quien, sucursal: Sucursal) => quien === "dueño" || quien.sucursal === sucursal;

/** Si puede hacer eso en esa sucursal. */
export function puede(quien: Quien, sucursal: Sucursal, accion: Accion): boolean {
  if (!trabajaEn(quien, sucursal)) return false;
  if (quien === "dueño" || quien.puesto !== "cocina") return true;
  // La cocina dice "Ya está" de lo suyo, o lo deshace. Entregar es de quien atiende las mesas.
  return accion.tipo === "parte" && accion.estacion === "cocina" && accion.estado !== "entregado" && accion.de !== "entregado";
}

// ---------- El pase para vincular un aparato ----------

/** "K7MP 2X9Q" → "k7mp2x9q": da igual cómo lo tecleen. */
export const limpiarPase = (escrito: string) => escrito.toLowerCase().replace(/[^a-z0-9]/g, "");

/** "k7mp2x9q" → "k7mp 2x9q" */
export const enDosPartes = (pase: string) => `${pase.slice(0, 4)} ${pase.slice(4)}`;
