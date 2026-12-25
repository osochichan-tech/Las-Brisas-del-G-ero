/* =============================================================
   pesos.js — Cómo se escribe una cantidad: 1157 → "$1,157"

   Una sola función para toda la página: si cada archivo tuviera la suya,
   tarde o temprano la misma cuenta se vería distinta en dos lugares.
   ============================================================= */

export const pesos = (cantidad) => `$${cantidad.toLocaleString("es-MX")}`;
