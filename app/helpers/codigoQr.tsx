// =============================================================================
// codigoQr — El QR de cada mesa: qué dirección lleva y cómo se dibuja.
// =============================================================================
import { encode } from "uqr";
import { SITIO_OFICIAL } from "../components/RedirigirOficial";
import type { Sucursal } from "./comanda";

/** La carta del restaurante, ya con la mesa puesta (la lee js/mesa.js en la página). */
export const cartaDeMesa = (sucursal: Sucursal, { numero, codigo }: { numero: number; codigo: string }) =>
  `${SITIO_OFICIAL}/carta.html?${new URLSearchParams({ sucursal, mesa: String(numero), codigo })}`;

/** El QR como un solo trazo de SVG, en una cuadrícula de `lado` × `lado`. */
export function dibujarQr(texto: string): { lado: number; trazo: string } {
  // ecc "Q": se puede leer aunque le tapen la cuarta parte. En una marisquería le va a caer salsa.
  const { size: lado, data: filas } = encode(texto, { ecc: "Q", border: 4 });
  let trazo = "";
  filas.forEach((fila, y) => {
    for (let x = 0; x < lado; x++) {
      if (!fila[x]) continue;
      // Los cuadritos negros que van seguidos se juntan en una barra: miles de piezas se vuelven unas cuantas
      const desde = x;
      while (fila[x + 1]) x++;
      const largo = x - desde + 1;
      trazo += `M${desde} ${y}h${largo}v1h-${largo}z`;
    }
  });
  return { lado, trazo };
}
