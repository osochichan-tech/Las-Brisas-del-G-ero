/* =============================================================
   mesa-logica.mjs — Las decisiones del modo mesa, sin navegador

   Uso:  node pruebas/mesa-logica.mjs

   Aquí no hay internet ni página: cada función recibe datos y
   regresa datos. El "almacén" y el "servidor" son de mentira.
   ============================================================= */

import assert from "node:assert/strict";
import { leerMesa, mesaActual, almacenDeMesa, armarEnvio, mandarPedido, mandarLlamada, pedirEstados } from "../js/mesa.js";
import { agregar, cargarPedido, guardarPedido, pedidoVacio } from "../js/pedido.js";

let fallas = 0;
async function prueba(nombre, funcion) {
  try {
    await funcion();
    console.log(`✓ ${nombre}`);
  } catch (error) {
    fallas++;
    console.log(`✗ ${nombre}\n    ${error.message.split("\n").slice(0, 6).join("\n    ")}`);
  }
}

// Un localStorage de mentira (guarda en un Map)
function almacenFalso() {
  const datos = new Map();
  return { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => datos.set(k, String(v)), removeItem: (k) => datos.delete(k), datos };
}

const MESA = { sucursal: "cubitos", numero: 4, codigo: "7kq2m" };
const HORA = 60 * 60 * 1000;


console.log("Leer el QR");

await prueba("un QR bien hecho", () => {
  assert.deepEqual(leerMesa("?sucursal=cubitos&mesa=4&codigo=7kq2m"), MESA);
  assert.deepEqual(leerMesa("?codigo=ab12c&mesa=12&sucursal=plutarco"), { sucursal: "plutarco", numero: 12, codigo: "ab12c" });
});

await prueba("sin QR, o con datos raros, no hay mesa", () => {
  for (const busqueda of [
    "", "?mesa=4", "?sucursal=cubitos&mesa=4", "?sucursal=centro&mesa=4&codigo=7kq2m",
    "?sucursal=cubitos&mesa=0&codigo=7kq2m", "?sucursal=cubitos&mesa=100&codigo=7kq2m",
    "?sucursal=cubitos&mesa=4a&codigo=7kq2m", "?sucursal=cubitos&mesa=4&codigo=<script>",
    "?sucursal=toString&mesa=4&codigo=7kq2m",
  ]) assert.equal(leerMesa(busqueda), null, busqueda);
});

await prueba("la pestaña recuerda su mesa aunque el QR ya no esté en la dirección", () => {
  const pestana = almacenFalso();
  assert.equal(mesaActual("", pestana), null);
  assert.deepEqual(mesaActual("?sucursal=cubitos&mesa=4&codigo=7kq2m", pestana), MESA);
  assert.deepEqual(mesaActual("", pestana), MESA);
  assert.equal(mesaActual("?sucursal=plutarco&mesa=9&codigo=zz999", pestana).numero, 9);   // se cambió de mesa
  assert.equal(mesaActual("", pestana).numero, 9);
});

await prueba("si la memoria de la pestaña trae basura o está prohibida, no truena", () => {
  const rota = almacenFalso();
  rota.setItem("brisas-mesa", '{"sucursal":"cubitos","numero":"4; drop table","codigo":5}');
  assert.equal(mesaActual("", rota), null);
  const prohibida = { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } };
  assert.equal(mesaActual("", prohibida), null);
  assert.deepEqual(mesaActual("?sucursal=cubitos&mesa=4&codigo=7kq2m", prohibida), MESA);
});


console.log("Guardar el pedido de la mesa");

const taco = { clave: "id:7|", nombre: "Tacos · Taco de camarón", tamano: null, precio: 45 };

await prueba("va aparte del pedido a domicilio", () => {
  const local = almacenFalso();
  guardarPedido(agregar(pedidoVacio(), { ...taco, nombre: "el de la casa" }), local);
  guardarPedido(agregar(pedidoVacio(), taco), almacenDeMesa(MESA, local));
  assert.equal(cargarPedido(local).lineas[0].nombre, "el de la casa");
  assert.equal(cargarPedido(almacenDeMesa(MESA, local)).lineas[0].nombre, taco.nombre);
});

await prueba("otra mesa, u otro día, empieza en blanco", () => {
  const local = almacenFalso();
  let ahora = Date.now();
  const reloj = () => ahora;
  guardarPedido(agregar(pedidoVacio(), taco), almacenDeMesa(MESA, local, reloj));
  assert.equal(cargarPedido(almacenDeMesa({ ...MESA, numero: 5 }, local, reloj)).lineas.length, 0);
  assert.equal(cargarPedido(almacenDeMesa({ ...MESA, sucursal: "plutarco" }, local, reloj)).lineas.length, 0);
  ahora += 3 * HORA;
  assert.equal(cargarPedido(almacenDeMesa(MESA, local, reloj)).lineas.length, 1, "tres horas después sigue");
  ahora += 7 * HORA;
  assert.equal(cargarPedido(almacenDeMesa(MESA, local, reloj)).lineas.length, 0, "diez horas después ya no");
});

await prueba("las comandas enviadas se guardan junto al pedido y se pueden poner al día", () => {
  const local = almacenFalso();
  const guardado = almacenDeMesa(MESA, local);
  guardado.anotarComanda({ folio: "f1", estado: "nuevo", total: 45, lineas: [] });
  guardarPedido(agregar(pedidoVacio(), taco), guardado);
  guardado.anotarComanda({ folio: "f2", estado: "nuevo", total: 90, lineas: [] });
  guardado.actualizarComandas([{ folio: "f1", estado: "preparando", total: 40, lineas: [] }, { folio: "ajena", estado: "listo" }]);
  const otraVez = almacenDeMesa(MESA, local);
  assert.deepEqual(otraVez.comandas().map((c) => [c.folio, c.estado, c.total]), [["f1", "preparando", 40], ["f2", "nuevo", 90]]);
  assert.equal(cargarPedido(otraVez).lineas.length, 1);
});


console.log("El folio: que un pedido no llegue dos veces");

await prueba("reintentar lo mismo usa el mismo folio; cambiar algo, otro", () => {
  const guardado = almacenDeMesa(MESA, almacenFalso());
  const primero = guardado.folioPara("A");
  assert.match(primero, /^[0-9a-f-]{36}$/);
  assert.equal(guardado.folioPara("A"), primero);
  assert.notEqual(guardado.folioPara("B"), primero);
});

await prueba("después de llegar, pedir otra ronda igual es un pedido nuevo", () => {
  const local = almacenFalso();
  const guardado = almacenDeMesa(MESA, local);
  const primero = guardado.folioPara("A");
  assert.equal(almacenDeMesa(MESA, local).folioPara("A"), primero, "recargar la página no lo cambia");
  guardado.anotarComanda({ folio: primero, estado: "nuevo", total: 45, lineas: [] });
  assert.notEqual(guardado.folioPara("A"), primero);
});


console.log("Lo que se le manda al restaurante");

const lineas = [
  { clave: "id:12|Mediano", nombre: "x", tamano: "Mediano", precio: 135, cantidad: 2, nota: " sin cebolla " },
  { clave: "id:12|Mediano|#2", nombre: "x", tamano: "Mediano", precio: 135, cantidad: 1, nota: "" },
  { clave: "id:40||A la diabla", nombre: "y", tamano: null, precio: 180, cantidad: 1, nota: "" },
  { clave: "id:41|Chico|A la diabla|#3", nombre: "z", tamano: "Chico", precio: 90, cantidad: 1, nota: "poco picante" },
];

await prueba("solo qué, cuánto y la nota: sin nombres ni precios (esos los pone el servidor)", () => {
  assert.deepEqual(armarEnvio(MESA, lineas, "f1"), {
    sucursal: "cubitos", mesa: 4, codigo: "7kq2m", folio: "f1",
    lineas: [
      { id: 12, tamano: "Mediano", opcion: null, cantidad: 2, nota: "sin cebolla" },
      { id: 12, tamano: "Mediano", opcion: null, cantidad: 1, nota: "" },
      { id: 40, tamano: null, opcion: "A la diabla", cantidad: 1, nota: "" },
      { id: 41, tamano: "Chico", opcion: "A la diabla", cantidad: 1, nota: "poco picante" },
    ],
  });
});

await prueba("con la carta de respaldo no hay ids: no se puede mandar", () => {
  assert.equal(armarEnvio(MESA, [{ ...lineas[0], clave: "nombre:cocteles/Camarón|Mediano" }], "f1"), null);
});


console.log("Hablar con el restaurante");

// Un fetch de mentira: anota lo que se le pide y contesta lo que digamos
function servidor(contestar) {
  const pedidos = [];
  globalThis.fetch = async (url, opciones = {}) => {
    pedidos.push({ url: String(url), metodo: opciones.method ?? "GET", cuerpo: opciones.body ? JSON.parse(opciones.body) : null });
    const { status = 200, datos = {} } = await contestar(pedidos.at(-1), opciones);
    return new Response(JSON.stringify(datos), { status });
  };
  return pedidos;
}

await prueba("mandar un pedido regresa la comanda como quedó en el restaurante", async () => {
  const pedidos = servidor(() => ({ datos: { pedido: 31, hora: "2026-12-23T19:42:00.000Z", total: 270, lineas: [{ cantidad: 2, nombre: "Cócteles · Camarón", tamano: "Mediano", precio: 135, nota: "" }] } }));
  const r = await mandarPedido(MESA, [lineas[0]], "f1");
  assert.equal(pedidos.length, 1);
  assert.match(pedidos[0].url, /\/_api\/mesa\/pedido$/);
  assert.equal(pedidos[0].cuerpo.folio, "f1");
  assert.deepEqual(r, { ok: true, comanda: { folio: "f1", pedido: 31, estado: "nuevo", hora: "2026-12-23T19:42:00.000Z", total: 270, lineas: [{ cantidad: 2, nombre: "Cócteles · Camarón", tamano: "Mediano", precio: 135, nota: "" }] } });
});

await prueba("cada falla dice qué hacer", async () => {
  const mensajeDe = async (status, error) => {
    servidor(() => ({ status, datos: { error } }));
    const r = await mandarPedido(MESA, [lineas[0]], "f1");
    assert.equal(r.ok, false);
    return r.mensaje;
  };
  assert.match(await mensajeDe(403, "mesa"), /escanea/i);
  assert.match(await mensajeDe(409, "carta"), /cambi/i);
  assert.match(await mensajeDe(429, "muchos"), /espera/i);
  assert.match(await mensajeDe(500, "algo-nuevo"), /mesero/i);
});

await prueba("sin internet, o si tarda demasiado, tampoco truena", async () => {
  globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
  assert.equal((await mandarPedido(MESA, [lineas[0]], "f1")).ok, false);
  assert.equal((await mandarLlamada(MESA, "mesero")).ok, false);
  assert.equal(await pedirEstados(["f1"]), null);
});

await prueba("llamar dice para qué", async () => {
  const pedidos = servidor(() => ({ datos: { ok: true } }));
  assert.deepEqual(await mandarLlamada(MESA, "cuenta"), { ok: true });
  assert.deepEqual(pedidos[0].cuerpo, { sucursal: "cubitos", mesa: 4, codigo: "7kq2m", motivo: "cuenta" });
});

await prueba("preguntar cómo van los pedidos", async () => {
  const pedidos = servidor(() => ({ datos: { pedidos: [{ folio: "f1", estado: "listo", total: 270, lineas: [] }] } }));
  assert.equal((await pedirEstados(["f1", "f2"]))[0].estado, "listo");
  assert.match(pedidos[0].url, /\/_api\/mesa\/estado\?folios=f1(,|%2C)f2$/);
  assert.equal(await pedirEstados([]), null);
  assert.equal(pedidos.length, 1, "sin folios no pregunta nada");
});

console.log(fallas ? `\n${fallas} falla(s)` : "\nTodo bien");
process.exit(fallas ? 1 : 0);
