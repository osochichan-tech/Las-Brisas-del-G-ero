/* =============================================================
   opciones-logica.mjs — Platillos que dan a escoger

   Uso (no necesita servidor ni navegador):
     node pruebas/opciones-logica.mjs

   En la carta impresa, "A la diabla, a las brisas o al mojo de ajo" es un
   renglón con varias preparaciones. En un pedido hay que saber cuál.
   ============================================================= */

import { readFileSync } from "node:fs";
import { opcionesDe, opcionesEnLlave } from "../js/opciones.js";
import { agregar, armarMensaje, claveDe, nombreDe, pedidoVacio, sincronizar } from "../js/pedido.js";

let fallas = 0;
function igual(obtenido, esperado, descripcion) {
  const bien = JSON.stringify(obtenido) === JSON.stringify(esperado);
  console.log(`${bien ? "✓" : "✗"} ${descripcion}${bien ? "" : `\n    esperaba ${JSON.stringify(esperado)}\n    salió    ${JSON.stringify(obtenido)}`}`);
  if (!bien) fallas++;
}

const CAMARONES = { nombre: "Camarones", id: "camarones" };
const ENTRADAS = { nombre: "Entradas", id: "entradas" };
const textos = (nombre, detalle) => opcionesDe({ nombre, detalle }, CAMARONES)?.opciones.map((o) => o.texto) ?? null;
const titulo = (nombre, categoria = CAMARONES, detalle) => opcionesDe({ nombre, detalle }, categoria)?.titulo;

console.log("Cuáles se escriben con llave, como en la carta impresa");
const enLlave = (nombre, detalle) => opcionesEnLlave({ nombre, detalle }, CAMARONES);
igual(enLlave("Hawaiano o al ajillo"), ["Hawaiano", "Al ajillo"], "las que se entienden solas, una por renglón");
igual(enLlave("Tostada de calamar, abulón, surimi o camarón"), [], "«Calamar» solo no dice que es una tostada: se queda en un renglón");
igual(enLlave("Crepas", "Nutella, fresa o zarzamora"), [], "las del detalle también se quedan como están");
igual(enLlave("Empanizado"), [], "y si no hay nada que escoger, tampoco");

console.log("Qué se puede escoger");
igual(textos("A la diabla, a las brisas, al mojo de ajo, a la mantequilla, a la veracruzana o a la maggie"),
  ["A la diabla", "A las brisas", "Al mojo de ajo", "A la mantequilla", "A la veracruzana", "A la maggie"], "una preparación por opción, con mayúscula");
igual(textos("Hawaiano o al ajillo"), ["Hawaiano", "Al ajillo"], "dos opciones");
igual(textos("Tostada de pulpo a la diabla o a las brisas"), ["A la diabla", "A las brisas"], "lo que comparten («Tostada de pulpo») no se repite");
igual(textos("Tostada a la diabla, al mojo o a las brisas"), ["A la diabla", "Al mojo", "A las brisas"], "también con tres");
igual(textos("Tostada de calamar, abulón, surimi o camarón"), ["Calamar", "Abulón", "Surimi", "Camarón"], "cuando lo que cambia es el ingrediente");
igual(textos("Al mojo de ajo, a la diabla o a las brisas"), ["Al mojo de ajo", "A la diabla", "A las brisas"], "«Al mojo de ajo» no se parte en el «de»");
igual(textos("Limón, pepino o pepino con limón"), ["Limón", "Pepino", "Pepino con limón"], "aguas de sabor");
igual(textos("Crepas", "Nutella, Philadelphia, lechera, fresa o zarzamora"), ["Nutella", "Philadelphia", "Lechera", "Fresa", "Zarzamora"], "si la lista está en el detalle, también");

console.log("Los que NO dan a escoger");
igual(textos("Empanada de camarón"), null, "un platillo normal");
igual(textos("Empanada Brisas", "Camarón, jaiba y calamar"), null, "«Camarón, jaiba y calamar» lleva todo: no es a escoger");
igual(textos("Pollo asado con papas"), null, "una «o» dentro de una palabra no cuenta");

console.log("El título de la hoja");
igual(titulo("A la diabla o a las brisas"), "Camarones", "si todo el nombre son opciones, el título es la categoría");
igual(titulo("Tostada de pulpo a la diabla o a las brisas", ENTRADAS), "Tostada de pulpo", "si no, lo que comparten");
igual(titulo("Tostada de calamar, abulón, surimi o camarón", ENTRADAS), "Tostada", "sin dejar un «de» colgando");
igual(titulo("Crepas", ENTRADAS, "Nutella o fresa"), "Crepas", "con la lista en el detalle, el nombre completo");

console.log("Cómo llega a la cocina");
const nombres = (nombre, categoria, detalle) => opcionesDe({ nombre, detalle }, categoria).opciones.map((o) => nombreDe({ nombre, detalle }, categoria, o.texto));
igual(nombres("A la diabla o a las brisas", CAMARONES), ["Camarones · A la diabla", "Camarones · A las brisas"], "«Camarones · A la diabla»");
igual(nombres("Tostada de pulpo a la diabla o a las brisas", ENTRADAS), ["Entradas · Tostada de pulpo a la diabla", "Entradas · Tostada de pulpo a las brisas"], "«Entradas · Tostada de pulpo a la diabla»");
igual(nombres("Tostada de calamar o abulón", ENTRADAS), ["Entradas · Tostada de calamar", "Entradas · Tostada de abulón"], "«Entradas · Tostada de abulón»");
igual(nombres("Crepas", ENTRADAS, "Nutella o fresa"), ["Entradas · Crepas: Nutella", "Entradas · Crepas: fresa"], "«Entradas · Crepas: fresa»");

console.log("En el pedido");
const PLATILLO = { id: 7, nombre: "A la diabla o a las brisas", precios: [185] };
const linea = (opcion) => ({ clave: claveDe(PLATILLO, null, CAMARONES, opcion), nombre: nombreDe(PLATILLO, CAMARONES, opcion), tamano: null, precio: 185 });
let pedido = agregar(agregar(agregar(pedidoVacio(), linea("A la diabla")), linea("A las brisas")), linea("A la diabla"));
igual(pedido.lineas.map((l) => `${l.cantidad} ${l.nombre}`), ["2 Camarones · A la diabla", "1 Camarones · A las brisas"], "cada preparación es su propia línea");
const carta = (platillo) => ({ categorias: [{ ...CAMARONES, platillos: [platillo] }] });
igual(sincronizar(pedido, carta({ ...PLATILLO, precios: [199] })).lineas.map((l) => `${l.nombre} $${l.precio}`),
  ["Camarones · A la diabla $199", "Camarones · A las brisas $199"], "al cambiar el precio se conserva la preparación");
igual(sincronizar(pedido, carta({ ...PLATILLO, nombre: "A la diabla o al ajillo" })).lineas.map((l) => Boolean(l.noDisponible)), [false, true], "si quitan «a las brisas» de la carta, esa línea avisa");
igual(armarMensaje(pedido).includes("2 × Camarones · A la diabla — $370"), true, "el mensaje dice «2 × Camarones · A la diabla — $370»");
// Los pedidos guardados antes de este cambio no traen preparación: no se pierden
const viejo = agregar(pedidoVacio(), { clave: "id:7|", nombre: "x", tamano: null, precio: 185 });
igual(sincronizar(viejo, carta(PLATILLO)).lineas[0].nombre, "Camarones · A la diabla o a las brisas", "un pedido guardado de antes sigue sirviendo");

console.log("Con la carta de verdad");
const real = JSON.parse(readFileSync(new URL("../data/carta.json", import.meta.url)));
const conOpciones = real.categorias.flatMap((c) => c.platillos.filter((p) => opcionesDe(p, c)).map((p) => `${c.id}/${p.nombre}`));
igual(conOpciones.length, 12, `12 platillos dan a escoger`);
if (conOpciones.length !== 12) console.log(conOpciones);

console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
process.exit(fallas ? 1 : 0);
