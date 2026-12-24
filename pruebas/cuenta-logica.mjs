/* =============================================================
   cuenta-logica.mjs — La cuenta de la mesa, sin navegador

   Uso:  node pruebas/cuenta-logica.mjs

   Con cuánto se puede pagar, qué se le dice a la persona y cuándo se
   puede afirmar que ya está pagada. El "servidor" es de mentira.
   ============================================================= */

import assert from "node:assert/strict";
import { billetes, enGrupos, leerCuenta, pagarEnLinea, queSigue } from "../js/cuenta.js";
import { almacenDeMesa, mandarLlamada } from "../js/mesa.js";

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

function almacenFalso() {
  const datos = new Map();
  return { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => datos.set(k, String(v)) };
}

function servidor(contestar) {
  const pedidos = [];
  globalThis.fetch = async (url, opciones = {}) => {
    pedidos.push({ url: String(url), cuerpo: opciones.body ? JSON.parse(opciones.body) : null });
    const { status = 200, datos = {} } = contestar();
    return new Response(JSON.stringify(datos), { status });
  };
  return pedidos;
}

const MESA = { sucursal: "cubitos", numero: 4, codigo: "7kq2m" };


console.log("En efectivo");

await prueba("ofrece los billetes que completan la cuenta, sin repetir", () => {
  assert.deepEqual(billetes(605), [650, 700, 1000]);
  assert.deepEqual(billetes(48), [50, 100, 500]);
  assert.deepEqual(billetes(500), [1000]);          // con uno de 500 ya es "justo"
  assert.deepEqual(billetes(1157), [1200, 1500, 2000]);
});


console.log("Qué sigue después de pedirla");

await prueba("dice quién viene y qué trae", () => {
  assert.match(queSigue({ como: "efectivo", con: 700 }, 605), /mesero.*\$95 de cambio/);
  assert.match(queSigue({ como: "terminal", con: null }, 605), /mesero.*terminal/);
  assert.match(queSigue({ como: "transferencia", con: null }, 605), /transferencia/);
});

await prueba("no promete un cambio que ya no cuadra", () => {
  for (const pedida of [{ como: "efectivo", con: null }, { como: "efectivo", con: 605 }, { como: "efectivo", con: 600 }, { como: null, con: null }]) {
    assert.doesNotMatch(queSigue(pedida, 605), /cambio|\$/, JSON.stringify(pedida));
    assert.match(queSigue(pedida, 605), /mesero/);
  }
});

await prueba("la CLABE se lee por partes", () => {
  assert.equal(enGrupos("032180000118359719"), "032 180 000 118 359 719");
});


console.log("Hablar con el restaurante");

const CUENTA = { falta: 605, pagado: 0, lineas: [], pedida: null, transferencia: null, enLinea: false };

await prueba("la cuenta se pide con el código de la mesa", async () => {
  const pedidos = servidor(() => ({ datos: CUENTA }));
  assert.deepEqual(await leerCuenta(MESA), CUENTA);
  assert.match(pedidos[0].url, /\/_api\/mesa\/cuenta\?sucursal=cubitos&mesa=4&codigo=7kq2m$/);
});

await prueba("si no se pudo saber (o el restaurante todavía no la manda), regresa null", async () => {
  servidor(() => ({ status: 404, datos: { error: "Not found" } }));
  assert.equal(await leerCuenta(MESA), null);
  servidor(() => ({ datos: { algo: "que no es una cuenta" } }));
  assert.equal(await leerCuenta(MESA), null);
  globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
  assert.equal(await leerCuenta(MESA), null);
});

await prueba("pedir la cuenta lleva cómo van a pagar", async () => {
  const pedidos = servidor(() => ({ datos: { ok: true } }));
  assert.deepEqual(await mandarLlamada(MESA, "cuenta", { como: "efectivo", con: 700 }), { ok: true });
  assert.deepEqual(pedidos[0].cuerpo, { sucursal: "cubitos", mesa: 4, codigo: "7kq2m", motivo: "cuenta", como: "efectivo", con: 700 });
});

await prueba("pagar con tarjeta desde aquí: manda lo que la persona vio y regresa a dónde ir", async () => {
  const pedidos = servidor(() => ({ datos: { url: "https://pagos.ejemplo/abc" } }));
  assert.deepEqual(await pagarEnLinea(MESA, 605), { ok: true, url: "https://pagos.ejemplo/abc" });
  assert.deepEqual(pedidos[0].cuerpo, { sucursal: "cubitos", mesa: 4, codigo: "7kq2m", monto: 605 });
});

await prueba("si la cuenta cambió mientras tanto, no cobra otra cantidad: lo dice", async () => {
  servidor(() => ({ status: 409, datos: { error: "cuenta" } }));
  const r = await pagarEnLinea(MESA, 605);
  assert.equal(r.ok, false);
  assert.match(r.mensaje, /cambiar/);
  servidor(() => ({ status: 500, datos: { error: "servidor" } }));
  assert.match((await pagarEnLinea(MESA, 605)).mensaje, /otra forma/);
});


console.log("¿Ya está pagada?");

await prueba("solo si debía y ya no debe", () => {
  const local = almacenFalso();
  const guardado = almacenDeMesa(MESA, local);
  assert.equal(guardado.anotarCuenta({ falta: 0, pagado: 0 }), null, "recién sentados no hay nada que pagar");
  assert.equal(guardado.anotarCuenta({ falta: 0, pagado: 850 }), null, "ni les toca ver lo que pagaron los de antes");
  assert.equal(guardado.anotarCuenta({ falta: 605, pagado: 0 }), null);
  assert.equal(guardado.anotarCuenta({ falta: 305, pagado: 300 }), null, "uno ya puso su parte");
  assert.equal(guardado.anotarCuenta({ falta: 0, pagado: 653 }), 653, "dice lo que cobró el restaurante, aunque haya pedido algo de último momento");
  assert.equal(almacenDeMesa(MESA, local).anotarCuenta({ falta: 0, pagado: 0 }), 653, "y si vuelve a abrir la hoja, sigue pagada");
  assert.equal(guardado.anotarCuenta({ falta: 48, pagado: 0 }), null, "si después pide algo más, vuelve a deber");
});

await prueba("sus comandas quedan pagadas, y las que pida después no", () => {
  const guardado = almacenDeMesa(MESA, almacenFalso());
  guardado.anotarComanda({ folio: "f1", estado: "entregado", total: 605, lineas: [] });
  guardado.anotarComanda({ folio: "f2", estado: "cancelado", total: 90, lineas: [] });
  guardado.anotarCuenta({ falta: 605, pagado: 0 });
  guardado.anotarCuenta({ falta: 0, pagado: 0 });
  guardado.anotarComanda({ folio: "f3", estado: "nuevo", total: 48, lineas: [] });
  assert.deepEqual(guardado.comandas().map((c) => [c.folio, Boolean(c.pagada)]), [["f1", true], ["f2", true], ["f3", false]]);
});

await prueba("si solo le cancelaron lo que pidió, no dice que pagó", () => {
  const guardado = almacenDeMesa(MESA, almacenFalso());
  guardado.anotarComanda({ folio: "f1", estado: "nuevo", total: 48, lineas: [] });
  guardado.anotarCuenta({ falta: 48, pagado: 0 });
  guardado.actualizarComandas([{ folio: "f1", estado: "cancelado", total: 48, lineas: [] }]);
  assert.equal(guardado.anotarCuenta({ falta: 0, pagado: 0 }), null);
});

console.log(fallas ? `\n${fallas} falla(s)` : "\nTodo bien");
process.exit(fallas ? 1 : 0);
