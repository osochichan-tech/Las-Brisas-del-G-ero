// =============================================================================
// conDeshacer — Lo que hacen los botones de Mesas, Cocina y Barra, y qué dicen.
//
// En vez de preguntar "¿estás seguro?" cada vez, se hace de una vez y por unos
// segundos se puede deshacer. Aquí va cada toque junto a su contrario, para que
// ninguno se quede sin él. Ver conDeshacer.spec.
// =============================================================================
import { lasDe, lugar, type Estacion } from "./estaciones";
import type { Accion, Comanda, Parte } from "./tablero";
import type { Aviso } from "./useAviso";

export function conDeshacer(hacer: (accion: Accion) => void, avisar: (aviso: Aviso) => void) {
  const tocar = (accion: Accion, texto: string, alReves: Accion) => {
    hacer(accion);
    avisar({ texto, boton: "Deshacer", alTocar: () => hacer(alReves) });
  };

  return {
    confirmar: ({ id, mesa, lineas }: Comanda) =>
      tocar({ tipo: "confirmar", id, confirmada: true }, `La comanda de la mesa ${mesa} ya está en ${lugar(lasDe(lineas))}`, { tipo: "confirmar", id, confirmada: false }),

    cancelar: ({ id, mesa }: Comanda) =>
      tocar({ tipo: "cancelar", id, cancelada: true }, `Se canceló la comanda de la mesa ${mesa}`, { tipo: "cancelar", id, cancelada: false }),

    /** La cocina termina y otra persona la lleva. */
    yaEsta: ({ id, mesa }: Comanda, estacion: Estacion) =>
      tocar(
        { tipo: "parte", id, estacion, estado: "listo", de: "preparando" },
        `Mesa ${mesa}: se le avisó al mesero`,
        { tipo: "parte", id, estacion, estado: "preparando", de: "listo" },
      ),

    /** Lo de la cocina se entrega cuando ya está; lo de la barra, directo: quien lo prepara es quien lo lleva. */
    entregar: ({ id, mesa }: Comanda, { estacion, estado }: Parte) =>
      tocar(
        { tipo: "parte", id, estacion, estado: "entregado", de: estado },
        `La mesa ${mesa} ya tiene lo de la ${estacion}`,
        { tipo: "parte", id, estacion, estado, de: "entregado" },
      ),

    mandarCuenta: (mesa: number) =>
      tocar({ tipo: "pedirCuenta", mesa, pedida: true }, `La cuenta de la mesa ${mesa} ya está en la barra`, { tipo: "pedirCuenta", mesa, pedida: false }),
  };
}
