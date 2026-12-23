/* =============================================================
   pinturas-logica.mjs — Qué pintura sale en la hoja de cada platillo

   Uso (no necesita servidor ni navegador):
     node pruebas/pinturas-logica.mjs

   Una pintura que no es del platillo confunde más que no poner ninguna: si en
   "Horchata" sale una jarra roja, parece que vas a pedir jamaica.
   ============================================================= */

import { existsSync, readFileSync } from "node:fs";
import { cualPintura, MEDIDAS } from "../js/pinturas.js";

let fallas = 0;
function revisar(bien, descripcion) {
  console.log(`${bien ? "✓" : "✗"} ${descripcion}`);
  if (!bien) fallas++;
}

const cual = (categoria, nombre) => cualPintura({ nombre }, { id: categoria });
function casos(titulo, lista) {
  console.log(titulo);
  for (const [categoria, nombre, esperada] of lista) {
    const sale = cual(categoria, nombre);
    revisar(sale === esperada, `${categoria}: «${nombre}» → ${esperada}${sale === esperada ? "" : ` (salió ${sale})`}`);
  }
}

casos("La de su sección, cuando retrata lo mismo", [
  ["mojarras", "Al mojo de ajo", "mojarras"],
  ["filetes", "Relleno de mariscos", "filetes"],
  ["entradas", "Ostiones en su concha", "entradas"],
  ["cremas", "Almeja", "cremas"],
  ["cocteles", "Vuelve a la vida", "cocteles"],
  ["caldos", "Cazuela de mariscos", "caldos"],
  ["tacos", "Camarón con tocino", "tacos"],
  ["carnes", "T-bone", "carnes"],
  ["postres", "Flan napolitano", "postres"],
]);

casos("Si no, la de lo primero que dice su nombre", [
  ["entradas", "Empanada de camarón", "camarones"],
  ["entradas", "Tostada de camarón con pulpo", "camarones"],
  ["entradas", "Quesadilla de pescado", "filetes"],
  ["cremas", "Salmón", "salmon"],
  ["cocteles", "Ostión", "entradas"],
  ["caldos", "De pescado", "filetes"],
  ["tacos", "Carnitas de atún", "atun"],
  ["arroz-y-o-espagueti", "Con pulpo", "pulpos"],
]);

casos("Las bebidas, según su sabor", [
  ["aguas", "Jamaica", "aguas"],
  ["aguas", "Horchata", "horchata"],
  ["aguas", "Limón, pepino o pepino con limón", "limonada"],
  ["aguas", "Naranjada", "naranjada"],
  ["aguas", "Botella de agua natural", "agua"],
  ["micheladas", "Clamato sin cerveza", "clamato"],
  ["micheladas", "Preparado con camarón y/u ostión", "micheladas"],
  ["malteadas", "Fresa, chocolate o vainilla", "malteadas"],
  ["malteadas", "Chocolate", "malteada-chocolate"],
  ["cafe", "Americano", "cafe"],
  ["cafe", "Capuchino", "capuchino"],
]);

casos("Y si nada le queda, una pila de platos", [
  ["entradas", "Ensalada Doña Bety", "platos"],
  ["cocteles", "Surimi", "platos"],
  ["carnes", "Pechuga a la plancha", "platos"],
  ["postres", "Pastel de chocolate", "platos"],
  ["parrilladas", "Mariscos", "platos"],
]);

console.log("Toda la carta");
const carta = JSON.parse(readFileSync(new URL("../data/carta.json", import.meta.url), "utf8"));
const todas = new Set(carta.categorias.flatMap((c) => c.platillos.map((p) => cualPintura(p, c))));
const sin = [...todas].filter((n) => !MEDIDAS[n] || !existsSync(new URL(`../assets/img/pinturas/${n}.webp`, import.meta.url)));
revisar(sin.length === 0, `cada pintura que se usa existe y tiene medidas (${todas.size})${sin.length ? `: falta ${sin.join(", ")}` : ""}`);

console.log(fallas ? `\n${fallas} por corregir` : "\nTodo bien");
process.exit(fallas ? 1 : 0);
