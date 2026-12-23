/* =============================================================
   buscar-logica.mjs — Las reglas del buscador de la carta

   Uso (no necesita servidor ni navegador):
     node pruebas/buscar-logica.mjs
   ============================================================= */

import { readFileSync } from "node:fs";
import { normalizar, palabrasDe, coincide, resaltar, filtrarCarta } from "../js/buscar.js";

let fallas = 0;
function igual(obtenido, esperado, descripcion) {
  const bien = JSON.stringify(obtenido) === JSON.stringify(esperado);
  console.log(`${bien ? "✓" : "✗"} ${descripcion}${bien ? "" : `\n    esperaba ${JSON.stringify(esperado)}\n    salió    ${JSON.stringify(obtenido)}`}`);
  if (!bien) fallas++;
}

console.log("Quitar acentos y mayúsculas");
igual(normalizar("Camarón AL Mojo de Piña"), "camaron al mojo de pina", "«Camarón AL Mojo de Piña» → «camaron al mojo de pina»");
igual(normalizar("Camaro\u0301n"), "camaron", "también si el acento viene como letra aparte (así copian algunos celulares)");

console.log("Palabras de la búsqueda");
igual(palabrasDe("  Pulpo   a la  diabla "), ["pulpo", "diabla"], "ignora espacios de más y palabras cortas que salen en todos («a», «la»)");
igual(palabrasDe("camarones"), ["camaron"], "el plural encuentra al singular: «camarones» → «camaron»");
igual(palabrasDe("tostadas"), ["tostada"], "«tostadas» → «tostada»");
igual(palabrasDe("res"), ["res"], "pero «res» no se corta");
igual(palabrasDe("a la"), ["a", "la"], "si solo hay palabras cortas, se usan: no hay otra cosa que buscar");
igual(palabrasDe("   "), [], "puros espacios = no hay búsqueda");

console.log("¿Coincide?");
igual(coincide("Tostada de pulpo a la diabla o a las brisas", ["diabla", "pulpo"]), true, "las palabras pueden ir en otro orden");
igual(coincide("Tostada de pulpo", ["pulpo", "diabla"]), false, "tienen que estar todas");
igual(coincide("Cócteles Camarón", ["coctel", "camaron"]), true, "la categoría cuenta: «coctel de camarón»");

console.log("Resaltar lo encontrado");
igual(resaltar("Empanada de camarón", ["camaron"]), [{ texto: "Empanada de ", marca: false }, { texto: "camarón", marca: true }], "marca la palabra y conserva su acento");
igual(resaltar("Camarón", ["pulpo"]), [{ texto: "Camarón", marca: false }], "si no está en el nombre, no marca nada");
igual(resaltar("Pulpo con pulpo", ["pulpo", "pul"]).map((p) => p.marca), [true, false, true], "marca todas las veces y no se encima");

console.log("Con la carta de verdad (el respaldo, 150 platillos)");
const carta = JSON.parse(readFileSync(new URL("../data/carta.json", import.meta.url)));
const total = (r) => r.reduce((n, c) => n + c.platillos.length, 0);
igual(total(filtrarCarta(carta, "")), 150, "sin búsqueda salen todos");
igual(total(filtrarCarta(carta, "torre")), 1, "«torre» → 1 platillo");
igual(filtrarCarta(carta, "torre")[0].platillos[0].nombre, "Torre de mariscos", "   y es la Torre de mariscos");
const mojarras = filtrarCarta(carta, "mojarra");
igual(mojarras.some((c) => c.nombre === "Mojarras" && c.platillos.length > 3), true, "«mojarra» trae toda la categoría Mojarras (sus platillos se llaman «A la diabla», «Frita»...)");
igual(total(filtrarCarta(carta, "camarones")), total(filtrarCarta(carta, "CAMARÓN")), "«camarones» y «CAMARÓN» encuentran lo mismo");
igual(filtrarCarta(carta, "sushi"), [], "«sushi» → nada");
igual(total(filtrarCarta(carta, "(.*")), 0, "los símbolos raros no rompen nada");

console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
process.exit(fallas ? 1 : 0);
