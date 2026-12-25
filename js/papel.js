/* =============================================================
   papel.js — Los renglones de una comanda (o de la cuenta) en papel

   Reciben { cantidad, nombre, tamano, precio, nota }, como los manda el
   restaurante, y regresan una <ul>. El dibujo del papel está en mesa.css.
   ============================================================= */

import { crear } from "./crear.js";
import { pesos } from "./pesos.js";

/** Escribe los renglones en esa lista (una <ul class="comanda__lineas">). */
export function escribirRenglones(lista, lineas) {
  lista.replaceChildren(...lineas.map(({ cantidad, nombre, tamano, precio, nota }) => {
    const renglon = crear("li", "comanda__linea");
    const [seccion, platillo] = nombre.split(" · ");
    const que = crear("span", "comanda__que");
    que.append(...(platillo ? [`${seccion} `, crear("strong", "", platillo)] : [crear("strong", "", nombre)]));
    if (tamano) que.append(` ${tamano}`);
    if (nota) que.append(crear("span", "comanda__nota", nota));
    // Los espacios no se ven (es una cuadrícula), pero separan las palabras al leerlas en voz alta
    renglon.append(crear("span", "comanda__cantidad", String(cantidad)), " ", que, " ", crear("span", "comanda__precio", pesos(precio * cantidad)));
    return renglon;
  }));
}
