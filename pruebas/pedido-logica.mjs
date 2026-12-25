/* =============================================================
   pedido-logica.mjs — Prueba la lógica del pedido (js/pedido.js)

   Uso (desde la raíz del proyecto):  node pruebas/pedido-logica.mjs

   pedido.js no toca la página ni la red: recibe datos y regresa datos.
   Por eso se prueba directo con Node, sin abrir un navegador.
   ============================================================= */

import {
  claveDe, nombreDe, pedidoVacio, cargarPedido, guardarPedido, agregar, cambiarCantidad,
  quitar, ponerNota, vaciar, descontar, cuenta, sincronizar, revisarEnvio, armarMensaje,
  enlaceWhatsApp, estaAbierto, resumenCuenta,
} from "../js/pedido.js";

let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

// Un "almacén" falso con la misma forma que localStorage
function almacenFalso(inicial = {}) {
  const datos = { ...inicial };
  return {
    getItem: (k) => (k in datos ? datos[k] : null),
    setItem: (k, v) => { datos[k] = String(v); },
    removeItem: (k) => { delete datos[k]; },
  };
}

const COCTEL = { clave: claveDe({ id: 30, nombre: "Cóctel de camarón" }, "Mediano"), nombre: "Cóctel de camarón", tamano: "Mediano", precio: 135 };
const EMPANADA = { clave: claveDe({ nombre: "Empanada de camarón" }, null), nombre: "Empanada de camarón", tamano: null, precio: 48 };

console.log("1. Claves");
revisar(claveDe({ id: 12, nombre: "X" }, "Mediano") === "id:12|Mediano", '   con id: "id:12|Mediano"');
revisar(claveDe({ nombre: "Empanada de camarón" }, null) === "nombre:Empanada de camarón|", "   sin id (respaldo): por nombre");
// "Camarón" existe en Cremas, Aguachiles, Cócteles, Tacos y Caldos: sin la categoría chocarían
revisar(claveDe({ nombre: "Camarón" }, null, { id: "tacos" }) !== claveDe({ nombre: "Camarón" }, null, { id: "caldos" }), "   sin id: la categoría separa platillos con el mismo nombre");
revisar(nombreDe({ nombre: "Camarón" }, { nombre: "Cócteles" }) === "Cócteles · Camarón", '   nombre para la cocina: "Cócteles · Camarón"');
revisar(nombreDe({ nombre: "Camarón" }) === "Camarón", "   sin categoría: solo el nombre");

console.log("2. Agregar, cantidades, quitar, notas");
let p = agregar(agregar(pedidoVacio(), EMPANADA), EMPANADA);
revisar(p.lineas.length === 1 && p.lineas[0].cantidad === 2, "   la misma clave dos veces suma en una línea");
revisar(JSON.stringify(cuenta(p)) === JSON.stringify({ platillos: 2, subtotal: 96 }), `   cuenta: 2 platillos, $96 (${JSON.stringify(cuenta(p))})`);
revisar(cambiarCantidad(p, EMPANADA.clave, 0).lineas[0].cantidad === 1, "   la cantidad no baja de 1");
revisar(cambiarCantidad(p, EMPANADA.clave, 150).lineas[0].cantidad === 99, "   ni sube de 99");
revisar(quitar(p, EMPANADA.clave).lineas.length === 0, "   quitar borra la línea");
revisar(ponerNota(p, EMPANADA.clave, "sin cebolla").lineas[0].nota === "sin cebolla", "   pone la nota");
revisar(p.lineas[0].nota === "", "   sin cambiar el pedido original (funciones puras)");
const conEntrega = { ...p, entrega: { ...p.entrega, nombre: "Ana" } };
const vacio = vaciar(conEntrega);
revisar(vacio.lineas.length === 0 && vacio.entrega.nombre === "Ana", "   vaciar borra platillos pero recuerda los datos de entrega");
// En la mesa: se mandan 2 empanadas y, mientras viaja el pedido, la persona agrega una más y un cóctel
const enviadas = agregar(pedidoVacio(), EMPANADA, 2).lineas;
const mientras = agregar(agregar(agregar(pedidoVacio(), EMPANADA, 2), EMPANADA), COCTEL);
const quedaron = descontar(mientras, enviadas).lineas.map((l) => [l.nombre, l.cantidad]);
revisar(JSON.stringify(quedaron) === '[["Empanada de camarón",1],["Cóctel de camarón",1]]', `   descontar quita solo lo que se mandó (${JSON.stringify(quedaron)})`);
revisar(descontar(agregar(pedidoVacio(), EMPANADA, 2), enviadas).lineas.length === 0, "   y si se mandó todo, queda vacío");

console.log("2b. Mismo platillo con otra nota");
const SIN_CEBOLLA = { ...EMPANADA, nota: "sin cebolla" };
const cantidades = (x) => x.lineas.map((l) => `${l.cantidad}${l.nota ? ` ${l.nota}` : ""}`).join(" + ");
let conNotas = agregar(agregar(pedidoVacio(), EMPANADA, 2), SIN_CEBOLLA);
revisar(cantidades(conNotas) === "2 + 1 sin cebolla", `   dos normales y una sin cebolla son dos líneas (${cantidades(conNotas)})`);
revisar(new Set(conNotas.lineas.map((l) => l.clave)).size === 2, "   cada línea tiene su propia clave");
conNotas = agregar(agregar(conNotas, { ...EMPANADA, nota: " sin cebolla " }), EMPANADA);
revisar(cantidades(conNotas) === "3 + 2 sin cebolla", `   pedir más de cada una suma en la suya (${cantidades(conNotas)})`);
// La nota también se puede escribir después, en la ventana "Tu pedido"
const anotada = ponerNota(agregar(pedidoVacio(), EMPANADA), EMPANADA.clave, "sin cebolla");
revisar(cantidades(agregar(anotada, EMPANADA)) === "1 sin cebolla + 1", "   otra normal no hereda la nota de la primera");
const reusada = agregar(quitar(conNotas, EMPANADA.clave), { ...EMPANADA, nota: "extra limón" });
revisar(new Set(reusada.lineas.map((l) => l.clave)).size === reusada.lineas.length, "   al quitar una y agregar otra, las claves no se repiten");
const hoy = sincronizar(conNotas, { categorias: [{ platillos: [{ nombre: "Empanada de camarón", precios: [52] }] }] });
revisar(hoy.lineas.every((l) => l.precio === 52 && !l.noDisponible), "   al ponerse al día con la carta se encuentran las dos");
const cocteles = agregar(agregar(pedidoVacio(), COCTEL), { ...COCTEL, nota: "sin catsup" });
const hoyC = sincronizar(cocteles, { categorias: [{ tamanos: ["Chico", "Mediano", "Grande"], platillos: [{ id: 30, nombre: "Cóctel de camarón", precios: [105, 140, 175] }] }] });
revisar(hoyC.lineas.every((l) => l.precio === 140), "   y con tamaño toma el precio de ese tamaño en las dos");

console.log("3. Guardar y cargar");
const almacen = almacenFalso();
guardarPedido(p, almacen);
revisar(JSON.stringify(cargarPedido(almacen)) === JSON.stringify(p), "   lo guardado se carga igual");
const VACIO = JSON.stringify(pedidoVacio());
revisar(JSON.stringify(cargarPedido(almacenFalso({ "brisas-pedido": "{roto" }))) === VACIO, "   datos rotos → pedido vacío");
revisar(JSON.stringify(cargarPedido(almacenFalso({ "brisas-pedido": '{"version":0}' }))) === VACIO, "   otra versión → pedido vacío");
const bloqueado = { getItem() { throw new Error("bloqueado"); }, setItem() { throw new Error("bloqueado"); } };
let lanzo = false;
try { cargarPedido(bloqueado); guardarPedido(p, bloqueado); } catch { lanzo = true; }
revisar(!lanzo && JSON.stringify(cargarPedido(bloqueado)) === VACIO, "   almacén bloqueado (modo privado) → sin error");
// Con las cookies bloqueadas, solo LEER window.localStorage ya lanza un error
const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("SecurityError"); } });
let lanzoAlLeer = false, cargado;
try { cargado = cargarPedido(); guardarPedido(p); } catch { lanzoAlLeer = true; }
if (original) Object.defineProperty(globalThis, "localStorage", original); else delete globalThis.localStorage;
revisar(!lanzoAlLeer && JSON.stringify(cargado) === VACIO, "   cookies bloqueadas (leer localStorage lanza error) → sin error");

revisar(resumenCuenta(agregar(pedidoVacio(), EMPANADA)) === "1 platillo · $48", "   resumen: «1 platillo · $48»");
revisar(resumenCuenta(agregar(pedidoVacio(), COCTEL, 2)) === "2 platillos · $270", "   resumen: «2 platillos · $270»");

console.log("4. Sincronizar con la carta actual");
const carta = { categorias: [{ tamanos: undefined, platillos: [{ nombre: "Empanada de camarón", precios: [52] }] }] };
const viejo = agregar(agregar(pedidoVacio(), { ...EMPANADA, precio: 40 }), { clave: claveDe({ nombre: "Platillo borrado" }, null), nombre: "Platillo borrado", tamano: null, precio: 99 });
const sinc = sincronizar(viejo, carta);
revisar(sinc.lineas[0].precio === 52, "   actualiza el precio ($40 → $52)");
revisar(sinc.lineas[1].noDisponible === true, '   marca "ya no está en la carta"');
revisar(cuenta(sinc).subtotal === 52, "   y no lo cuenta");
const cartaConIds = { categorias: [{ tamanos: ["Chico", "Mediano", "Grande"], platillos: [{ id: 30, nombre: "Cóctel de camarón", precios: [105, 140, 175] }] }] };
revisar(sincronizar(agregar(pedidoVacio(), COCTEL), cartaConIds).lineas[0].precio === 140, "   con ids y tamaño: toma el precio de ese tamaño");
const cartaRespaldo = { categorias: [
  { id: "cremas", nombre: "Cremas", platillos: [{ nombre: "Camarón", precios: [95] }] },
  { id: "tacos", nombre: "Tacos", platillos: [{ nombre: "Camarón", precios: [45] }] }] };
const taco = { clave: claveDe({ nombre: "Camarón" }, null, { id: "tacos" }), nombre: "Tacos · Camarón", tamano: null, precio: 40 };
const sTaco = sincronizar(agregar(pedidoVacio(), taco), cartaRespaldo).lineas[0];
revisar(sTaco.precio === 45 && sTaco.nombre === "Tacos · Camarón", `   respaldo: encuentra el de su categoría (${sTaco.nombre} $${sTaco.precio})`);

console.log("5. Revisar antes de enviar");
const completo = (cambios = {}) => {
  let x = ponerNota(agregar(agregar(pedidoVacio(), COCTEL, 2), EMPANADA), EMPANADA.clave, "sin cebolla");
  return { ...x, entrega: { ...x.entrega, nombre: "Ana López", direccion: "Calle Hidalgo 12, col. Centro", referencias: "casa azul, junto a la tienda", ubicacion: "https://maps.google.com/?q=20.1234,-98.7321", pago: "efectivo", pagaCon: "500", ...cambios } };
};
revisar(revisarEnvio(pedidoVacio()).campo === "lineas", "   sin platillos → lineas");
const soloBorrados = sincronizar(agregar(pedidoVacio(), { clave: "nombre:Nada|", nombre: "Nada", tamano: null, precio: 1 }), carta);
const r0 = revisarEnvio({ ...soloBorrados, entrega: completo().entrega });
revisar(r0.campo === "lineas" && r0.mensaje === "Ninguno de tus platillos está disponible ahora.", `   solo no disponibles → "${r0.mensaje}"`);
revisar(revisarEnvio(completo({ nombre: " " })).campo === "nombre", "   domicilio sin nombre → nombre");
revisar(revisarEnvio(completo({ direccion: "" })).campo === "direccion", "   domicilio sin dirección → direccion");
revisar(revisarEnvio(completo({ modo: "recoger", sucursal: null })).campo === "sucursal", "   recoger sin sucursal → sucursal");
revisar(revisarEnvio(completo({ modo: "recoger", direccion: "", sucursal: "Plutarco" })).ok === true, "   recoger no pide dirección");
revisar(revisarEnvio(completo()).ok === true, "   completo → ok");

console.log("6. El mensaje de WhatsApp");
const m = armarMensaje(completo());
const orden = ["*PEDIDO – Las Brisas del Güero*", "2 × Cóctel de camarón (Mediano) — $270", "1 × Empanada de camarón — $48", "   Nota: sin cebolla",
  "*Subtotal: $318*", "Envío: por confirmar", "*ENTREGA A DOMICILIO*", "Nombre: Ana López", "Dirección: Calle Hidalgo 12, col. Centro",
  "Referencias: casa azul, junto a la tienda", "Ubicación: https://maps.google.com/?q=20.1234,-98.7321", "Pago: efectivo (paga con $500)",
  "Quedo pendiente de que me confirmen el total. ¡Gracias!"];
let pos = -1, enOrden = true;
for (const t of orden) { const i = m.indexOf(t); if (i <= pos) { enOrden = false; console.log(`     falta o fuera de orden: ${t}`); } pos = i; }
revisar(enOrden, "   a domicilio: todo en orden");
revisar(!armarMensaje(completo({ ubicacion: null })).includes("Ubicación"), "   sin ubicación no hay renglón de ubicación");
revisar(armarMensaje(completo({ pago: "transferencia", pagaCon: "500" })).includes("Pago: transferencia") && !armarMensaje(completo({ pago: "transferencia", pagaCon: "500" })).includes("paga con"), "   transferencia sin «paga con»");
revisar(armarMensaje(completo({ pagaCon: "500 pesos" })).includes("Pago: efectivo (paga con $500)"), "   «500 pesos» → saca solo el número ($500)");
revisar(armarMensaje(completo({ pagaCon: "$1,000" })).includes("(paga con $1,000)"), "   «$1,000» sigue siendo $1,000");
revisar(!armarMensaje(completo({ pagaCon: "lo justo" })).includes("paga con"), "   sin números → no pone «paga con»");
revisar(!armarMensaje(completo({ modo: "recoger", sucursal: "Cubitos", pagaCon: "500" })).includes("paga con"), "   al recoger nunca sale «paga con»");
const rec = armarMensaje(completo({ modo: "recoger", sucursal: "Plutarco", pago: "tarjeta" }));
revisar(rec.includes("*PASA A RECOGER*") && rec.includes("Sucursal: Plutarco") && !rec.includes("Envío") && !rec.includes("Dirección"), "   recoger: sucursal, sin envío ni dirección");
const raro = ponerNota(completo(), EMPANADA.clave, "sin cebolla & sin #picante? 🌶️\nporfa");
const url = enlaceWhatsApp(raro);
revisar(url.startsWith("https://wa.me/527712211301?text="), "   enlace a wa.me/527712211301");
revisar(decodeURIComponent(url.split("?text=")[1]) === armarMensaje(raro), "   & # ? emoji y saltos de línea llegan íntegros");

console.log("7. Horario (hora de Pachuca)");
revisar(estaAbierto(new Date("2026-12-17T14:59:00Z")) === false, "   8:59 am → cerrado");
revisar(estaAbierto(new Date("2026-12-17T15:00:00Z")) === true, "   9:00 am → abierto");
revisar(estaAbierto(new Date("2026-12-18T00:59:00Z")) === true, "   6:59 pm → abierto");
revisar(estaAbierto(new Date("2026-12-18T01:00:00Z")) === false, "   7:00 pm → cerrado");

console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
process.exit(fallas ? 1 : 0);
