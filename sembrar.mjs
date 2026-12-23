// Llena el laboratorio como un sábado a las 3: pasa por los mismos endpoints que usan el teléfono y las pantallas.
import postgres from "postgres"; import superjson from "superjson";
const API = "http://localhost:8790/_api"; const sql = postgres(process.env.FLOOT_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5544/floot");
const galleta = (await fetch("http://localhost:8790/__entrar")).headers.get("set-cookie").split(";")[0];
const admin = async (ruta, cuerpo) => { const r = await fetch(`${API}/admin/${ruta}`, { method: "POST", headers: { cookie: galleta, "content-type": "application/json" }, body: superjson.stringify(cuerpo) }); const d = superjson.parse(await r.text()); if (d.error) throw new Error(d.error); return d; };
await sql`truncate orders, llamadas, mesas restart identity cascade`; await sql`select setval('orders_id_seq', 124)`;
await admin("codigos", { sucursal: "cubitos", cuantas: 12 }); await admin("codigos", { sucursal: "plutarco", cuantas: 8 });
const mesas = Object.fromEntries((await sql`select numero, codigo from mesas where sucursal='cubitos'`).map((m) => [m.numero, m.codigo]));
const tel = async (ruta, cuerpo) => { const r = await fetch(`${API}/mesa/${ruta}`, { method: "POST", headers: { origin: "http://localhost:8765" }, body: JSON.stringify(cuerpo) }); const d = await r.json(); if (!r.ok) throw new Error(`${ruta} ${JSON.stringify(cuerpo)} ${JSON.stringify(d)}`); return d; };
const CALMA = process.argv[2] === "calma";
const l = (id, cantidad = 1, { tamano = null, opcion = null, nota = "" } = {}) => ({ id, cantidad, tamano, opcion, nota });
const pide = async (mesa, minutos, ...lineas) => { const { pedido } = await tel("pedido", { sucursal: "cubitos", mesa, codigo: mesas[mesa], folio: crypto.randomUUID(), lineas }); await sql`update orders set created_at = now() - ${minutos + " minutes"}::interval where id = ${pedido}`; return pedido; };
const mover = async (id, de, estado, hace) => { await admin("tablero", { sucursal: "cubitos", accion: { tipo: "estado", id, de, estado } }); if (estado === "preparando") await sql`update orders set confirmed_at = now() - ${hace + " minutes"}::interval where id = ${id}`; if (estado === "listo") await sql`update orders set ready_at = now() - ${hace + " minutes"}::interval where id = ${id}`; };
// servidas
let id = await pide(2, 62, l(13), l(142, 4)); await mover(id, "nuevo", "preparando", 60); await mover(id, "preparando", "listo", 45); await mover(id, "listo", "entregado");
id = await pide(9, 48, l(97), l(41), l(137, 1, { tamano: "Jarra" })); await mover(id, "nuevo", "preparando", 46); await mover(id, "preparando", "listo", 30); await mover(id, "listo", "entregado");
// en la cocina
id = await pide(7, CALMA ? 13 : 31, l(40), l(35, 2, { nota: "Uno sin arroz" }), l(116)); await mover(id, "nuevo", "preparando", CALMA ? 11 : 29);
if (!CALMA) { id = await pide(11, 20, l(18, 1, { nota: "Bien picoso" }), l(19), l(145, 2)); await mover(id, "nuevo", "preparando", 18); }
id = await pide(5, 9, l(112), l(32, 2, { tamano: "Grande" }), l(132, 1, { tamano: "Jarra" })); await mover(id, "nuevo", "preparando", 7);
if (!CALMA) { id = await pide(3, 3, l(57), l(52)); await mover(id, "nuevo", "preparando", 1);
// lista para llevar
id = await pide(8, 24, l(1, 3), l(8, 2)); await mover(id, "nuevo", "preparando", 22); await mover(id, "preparando", "listo", 2);
// nuevas
await pide(4, 2, l(30, 2, { tamano: "Mediano" }), l(13, 1, { nota: "Con la salsa aparte" }), l(142, 3));
await pide(12, 0, l(114), l(131, 1, { tamano: "Jarra" }));
await tel("llamada", { sucursal: "cubitos", mesa: 9, codigo: mesas[9], motivo: "cuenta" });
await tel("llamada", { sucursal: "cubitos", mesa: 1, codigo: mesas[1], motivo: "mesero" }); await sql`update llamadas set created_at = now() - interval '1 minute' where motivo='cuenta'`;
}
console.log("mesa 4:", mesas[4]); await sql.end();
