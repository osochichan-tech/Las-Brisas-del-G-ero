// =============================================================================
// puestos — Qué puede ver y qué puede tocar cada aparato del restaurante.
//
// El dueño entra con su cuenta y puede todo. Las demás tabletas y teléfonos están
// vinculados a un puesto y a una sucursal (ver aparatos): el de la cocina no
// cobra ni ve las ventas.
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

const DE_CADA_PUESTO: Record<Puesto, Pantalla[]> = {
  mesero: ["/mesas", "/cocina", "/barra"], // si nadie tiene tableta en la cocina, él dice qué ya está
  cocina: ["/cocina"],
  barra: ["/barra"],
};

/** Las pantallas que le tocan. La primera es la suya. */
export const pantallasDe = (quien: Quien): Pantalla[] =>
  quien === "dueño" ? (Object.keys(PANTALLAS) as Pantalla[]) : DE_CADA_PUESTO[quien.puesto];

export const trabajaEn = (quien: Quien, sucursal: Sucursal) => quien === "dueño" || quien.sucursal === sucursal;

/** Si puede hacer eso en esa sucursal. */
export function puede(quien: Quien, sucursal: Sucursal, accion: Accion): boolean {
  if (!trabajaEn(quien, sucursal)) return false;
  if (quien === "dueño" || quien.puesto === "mesero") return true;
  if (accion.tipo === "pagar" || accion.tipo === "quitarPago") return quien.puesto === "barra"; // hay quien prefiere pagar ahí
  // La cocina y la barra dicen "Ya está", o lo deshacen. Entregar es del mesero.
  return accion.tipo === "parte" && accion.estacion === quien.puesto && accion.estado !== "entregado" && accion.de !== "entregado";
}

// ---------- El pase para vincular un aparato ----------

/** "K7MP 2X9Q" → "k7mp2x9q": da igual cómo lo tecleen. */
export const limpiarPase = (escrito: string) => escrito.toLowerCase().replace(/[^a-z0-9]/g, "");

/** "k7mp2x9q" → "k7mp 2x9q" */
export const enDosPartes = (pase: string) => `${pase.slice(0, 4)} ${pase.slice(4)}`;
