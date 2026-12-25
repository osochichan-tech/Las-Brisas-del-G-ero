// Cobrar de mentira en la copia de Floot, con su propia base de datos (aparte de la del restaurante).
// El teléfono pide y dice cómo paga; el mesero y la barra cobran, se equivocan, y a veces tocan a la vez.
// Se corre con run_code_in_vm en la COPIA. En el laboratorio: node ../subida/ensayo-lab.mjs
import { randomUUID } from "node:crypto";
const API = globalThis.API_DE_PRUEBA ?? "https://COPIA.sandbox.floot.app/_api";
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

let mal = 0;
const ok = (bien, que, extra) => { if (!bien) mal++; console.log(`${bien ? "✓" : "✗"} ${que}${bien ? "" : "  → " + JSON.stringify(extra)?.slice(0, 600)}`); };
const igual = (a, b, que) => ok(JSON.stringify(a) === JSON.stringify(b), que, { salió: a, esperaba: b });

// Floot no deja pasar más de 20 llamadas a una misma dirección en 5 segundos
const hace = {}; const tardaron = [];
async function manda(ruta, cuerpo) {
  const u = (hace[ruta] ??= []);
  while (u.filter((t) => Date.now() - t < 5600).length >= 17) await espera(150);
  const t0 = Date.now(); u.push(t0);
  const r = await fetch(`${API}/${ruta}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  const t = await r.text(); if (!r.ok) throw new Error(`${ruta} ${r.status} ${t.slice(0, 300)}`);
  if (cuerpo.json?.accion?.tipo === "pagar") tardaron.push(Date.now() - t0);
  return JSON.parse(t);
}
const q = async (query) => (await _floot.runSQLQuery({ query })).rows;
const restaurante = async (cuerpo = {}) => (await manda("__dev/mesas", { json: { sucursal: "cubitos", ...cuerpo } })).json;
const toca = (quien, accion) => restaurante({ quien, accion });
const paga = (mesa, monto, metodo = "efectivo", id = randomUUID()) => ({ tipo: "pagar", id, mesa, metodo, monto });
const quita = (id) => ({ tipo: "quitarPago", id });

const codigo = Object.fromEntries((await q("select numero, codigo from mesas where sucursal = 'cubitos' and activa")).map((m) => [m.numero, m.codigo]));
const telefono = async (ruta, cuerpo) => {
  const p = await manda("__dev/puente", { ruta: `mesa/${ruta}`, metodo: cuerpo ? "POST" : "GET", origen: "http://localhost:8765", cuerpo: cuerpo && JSON.stringify(cuerpo) });
  if (p.status !== 200) throw new Error(`teléfono ${ruta.split("?")[0]} ${p.status} ${p.cuerpo}`);
  return JSON.parse(p.cuerpo);
};
const enLa = (mesa) => ({ sucursal: "cubitos", mesa, codigo: codigo[mesa] });
const cuenta = (mesa) => telefono(`cuenta?${new URLSearchParams(enLa(mesa))}`);
/** Una mesa que pidió una Torre ($260) y una empanada ($48), y ya se la llevaron. */
async function comio(mesa) {
  const folio = randomUUID();
  const { pedido: id } = await telefono("pedido", { ...enLa(mesa), folio, lineas: [13, 1].map((id) => ({ id, cantidad: 1, tamano: null, opcion: null, nota: "" })) });
  await toca("mesero", { tipo: "confirmar", id, confirmada: true });
  for (const estacion of ["cocina", "barra"]) for (const [de, estado] of [["preparando", "listo"], ["listo", "entregado"]]) await toca("mesero", { tipo: "parte", id, estacion, de, estado });
  return { id, folio };
}
const DESCUADRES = `select * from (select mesa_id, paid_at as hora, sum(total)::int as pidieron from orders where paid_at is not null group by 1, 2) c
  full join (select mesa_id, cerrado_at as hora, sum(monto)::int as pagaron from pagos where cerrado_at is not null and quitado_at is null group by 1, 2) p using (mesa_id, hora) where c.pidieron is distinct from p.pagaron`;

try {
  console.log("1. La base de datos");
  igual((await q("select table_name || '.' || column_name as c from information_schema.columns where table_schema = 'public' and (table_name in ('pagos', 'cuenta_banco') or (table_name = 'llamadas' and column_name in ('como', 'con', 'vista_at'))) order by 1")).length, 17, "tiene las tablas y columnas de los pagos");
  for (const [que, orden] of [
    ["un pago de $0", "insert into pagos (id, mesa_id, metodo, monto, cobrado_por) select gen_random_uuid(), min(id), 'efectivo', 0, 'x' from mesas"],
    ["una forma de pago inventada", "insert into pagos (id, mesa_id, metodo, monto, cobrado_por) select gen_random_uuid(), min(id), 'fiado', 10, 'x' from mesas"],
    ["quitar un pago sin decir quién", "insert into pagos (id, mesa_id, metodo, monto, cobrado_por, quitado_at) select gen_random_uuid(), min(id), 'efectivo', 10, 'x', now() from mesas"],
    ["una CLABE de 17 números", "insert into cuenta_banco (banco, clabe, titular) values ('x', '00000000000000000', 'x')"],
  ]) {
    const dijo = await _floot.runSQLQuery({ query: orden, reasonAndExplanationForNotReadOnly: "Comprobar que la base rechaza un pago mal hecho" }).then((r) => r.error ?? "aceptado", (e) => e.message);
    igual(await q("select (select count(*)::int from pagos) as pagos, (select count(*)::int from cuenta_banco) as bancos"), [{ pagos: 0, bancos: 0 }], `no deja guardar ${que} (${/check constraint "?(\w+)/.exec(JSON.stringify(dijo))?.[1] ?? String(dijo).slice(0, 80)})`);
  }

  console.log("2. Pagar entre dos");
  const pedido = await comio(5);
  let c = await cuenta(5); igual([c.falta, c.pagado, c.pedida, c.transferencia, c.enLinea], [308, 0, null, null, false], "el teléfono ve su cuenta: $308");
  await telefono("llamada", { ...enLa(5), motivo: "cuenta", como: "efectivo", con: 500 });
  igual((await cuenta(5)).pedida, { como: "efectivo", con: 500 }, "avisa que paga en efectivo, con $500");
  const uno = paga(5, 154);
  const [a] = await Promise.all([toca("mesero", uno), toca("mesero", uno)]);
  igual([a.porQueNo, (await q(`select count(*)::int as n from pagos where id = '${uno.id}'`))[0].n], [null, 1], "el mismo cobro mandado dos veces a la vez se guarda una");
  c = await cuenta(5); igual([c.falta, c.pagado], [154, 154], "y le falta la mitad");
  const [dos, tres] = [paga(5, 154, "terminal"), paga(5, 154)];
  await Promise.all([toca("mesero", dos), toca("barra", tres)]);
  const pagos5 = await q("select p.id, p.monto, p.metodo from pagos p join mesas m on m.id = p.mesa_id where m.sucursal = 'cubitos' and m.numero = 5 and p.quitado_at is null");
  igual([pagos5.length, pagos5.reduce((s, p) => s + p.monto, 0)], [2, 308], "el mesero y la barra cobran el resto en el mismo instante: entra uno solo");
  igual(await q(`select count(distinct h)::int as horas, bool_and(h is not null) as todas from (select paid_at as h from orders where id = ${pedido.id} union all select cerrado_at from pagos p join mesas m on m.id = p.mesa_id where m.numero = 5 and m.sucursal = 'cubitos' union all select atendida_at from llamadas l join mesas m on m.id = l.mesa_id where m.numero = 5 and m.sucursal = 'cubitos' and motivo = 'cuenta') x`), [{ horas: 1, todas: true }], "el pedido, los dos pagos y la llamada se cierran con la misma hora exacta");
  c = await cuenta(5); igual([c.falta, c.pedida, (await telefono(`estado?folios=${pedido.folio}`)).pedidos[0].pagada], [0, null, true], "el teléfono se entera de que ya está pagada");

  console.log("3. Se equivocaron");
  const ultimo = pagos5.find((p) => p.id !== uno.id);
  let r = await toca("barra", quita(ultimo.id));
  igual([r.porQueNo, (await cuenta(5)).falta], [null, 154], "la barra quita un pago y la cuenta se vuelve a abrir");
  const marca = `select quitado_por, quitado_at from pagos where id = '${ultimo.id}'`; const antes = await q(marca);
  igual(antes[0].quitado_por, "Prueba: barra", "el pago quitado sigue ahí, con quién lo quitó");
  await toca("mesero", quita(ultimo.id)); igual(await q(marca), antes, "si lo quitan otra vez no cambia nada, ni la hora");
  await toca("mesero", { ...paga(5, 154), id: ultimo.id }); igual(await q(marca), antes, "y si llega tarde el cobro de antes, no revive");
  r = await toca("barra", paga(5, 154, "terminal"));
  igual(r.pagos.filter((p) => p.mesa === 5 && p.sucursal === "cubitos").map((p) => [p.metodo, p.monto, p.cobradoPor, p.quitadoPor]).length, 3, "la caja enseña los tres: los dos buenos y el tachado");

  console.log("4. La cuenta de banco");
  await comio(6);
  await restaurante({ banco: { banco: "Banco de prueba", clabe: "000000000000000000", titular: "Prueba" } });
  igual([(await cuenta(6)).transferencia?.clabe, (await cuenta(7)).transferencia], ["000000000000000000", null], "solo la ve la mesa que debe algo");
  await restaurante({ banco: null }); igual((await cuenta(6)).transferencia, null, "y si el dueño la quita, ya no se ofrece");

  console.log("5. Todos a la vez");
  // El mesero manda la cuenta a la barra justo cuando el cliente la pide: antes se quedaban esperando uno al otro
  const rondas = [];
  for (let i = 0; i < 5; i++) rondas.push(...(await Promise.allSettled([toca("mesero", { tipo: "pedirCuenta", mesa: 6, pedida: true }), telefono("llamada", { ...enLa(6), motivo: "cuenta", como: "terminal" })])));
  igual(rondas.filter((x) => x.status === "rejected").map((x) => x.reason.message), [], "el mesero y el cliente piden la cuenta juntos, cinco veces: nadie se queda esperando");
  await comio(7);
  const juntos = await Promise.allSettled([6, 7].flatMap((mesa) => ["mesero", "barra", "dueño"].map((quien) => toca(quien, paga(mesa, 308)))));
  igual(juntos.filter((x) => x.status === "rejected").map((x) => x.reason.message), [], "seis cobros al mismo tiempo en dos mesas: todos contestan");
  igual((await q("select m.numero, count(*)::int as pagos, sum(p.monto)::int as total from pagos p join mesas m on m.id = p.mesa_id where m.sucursal = 'cubitos' and m.numero in (6, 7) and p.quitado_at is null group by 1 order by 1")), [{ numero: 6, pagos: 1, total: 308 }, { numero: 7, pagos: 1, total: 308 }], "y cada mesa se cobró una sola vez");
  igual(await q(DESCUADRES), [], "en todas las cuentas cerradas, lo que pagaron es lo que pidieron");
} catch (e) { mal++; console.log("✗ se detuvo:", String(e.message).slice(0, 500)); }
tardaron.sort((a, b) => a - b); console.log(`Un cobro tarda ${tardaron[tardaron.length >> 1]} ms (el más lento, ${tardaron.at(-1)} ms)`);
console.log(mal ? `${mal} mal` : "Todo bien");
