// Llena el laboratorio como un sábado a las 3: pasa por los mismos endpoints que usan el teléfono y las pantallas.
import postgres from "postgres"; import superjson from "superjson";
const API = "http://localhost:8790/_api"; const sql = postgres(process.env.FLOOT_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5544/floot");
const galleta = (await fetch("http://localhost:8790/__entrar")).headers.get("set-cookie").split(";")[0];
const admin = async (ruta, cuerpo) => { const r = await fetch(`${API}/admin/${ruta}`, { method: "POST", headers: { cookie: galleta, "content-type": "application/json" }, body: superjson.stringify(cuerpo) }); const d = superjson.parse(await r.text()); if (d.error) throw new Error(d.error); return d; };
await sql`truncate orders, llamadas, mesas, aparatos restart identity cascade`; await sql`select setval('orders_id_seq', 124)`;
await admin("codigos", { sucursal: "cubitos", cuantas: 7 }); await admin("codigos", { sucursal: "plutarco", cuantas: 16 });
const mesas = Object.fromEntries((await sql`select numero, codigo from mesas where sucursal='cubitos'`).map((m) => [m.numero, m.codigo]));
const tel = async (ruta, cuerpo) => { const r = await fetch(`${API}/mesa/${ruta}`, { method: "POST", headers: { origin: "http://localhost:8765" }, body: JSON.stringify(cuerpo) }); const d = await r.json(); if (!r.ok) throw new Error(`${ruta} ${JSON.stringify(cuerpo)} ${JSON.stringify(d)}`); return d; };
const CALMA = process.argv[2] === "calma";
const l = (id, cantidad = 1, { tamano = null, opcion = null, nota = "" } = {}) => ({ id, cantidad, tamano, opcion, nota });
const pide = async (mesa, minutos, ...lineas) => { const { pedido } = await tel("pedido", { sucursal: "cubitos", mesa, codigo: mesas[mesa], folio: crypto.randomUUID(), lineas }); await sql`update orders set created_at = now() - ${minutos + " minutes"}::interval where id = ${pedido}`; return pedido; };
const toca = (accion) => admin("tablero", { sucursal: "cubitos", accion });
const confirma = async (id, hace) => { await toca({ tipo: "confirmar", id, confirmada: true }); await sql`update orders set confirmed_at = now() - ${hace + " minutes"}::interval where id = ${id}`; };
const termina = async (id, estacion, hace) => { await toca({ tipo: "parte", id, estacion, de: "preparando", estado: "listo" }); const lista = new Date(Date.now() - hace * 60000).toISOString(); await sql`update orders set partes = (select jsonb_agg(case when p->>'estacion' = ${estacion} then p || jsonb_build_object('lista', ${lista}::text) else p end) from jsonb_array_elements(partes) p) where id = ${id}`; };
const entrega = (id, estacion) => toca({ tipo: "parte", id, estacion, de: "listo", estado: "entregado" });
// servidas
let id = await pide(1, 62, l(13), l(142, 4)); await confirma(id, 60); await termina(id, "barra", 56); await entrega(id, "barra");
id = await pide(2, 48, l(97), l(41), l(137, 1, { tamano: "Jarra" })); await confirma(id, 46); for (const [e, h] of [["barra", 43], ["cocina", 30]]) { await termina(id, e, h); await entrega(id, e); }
// preparándose
id = await pide(3, CALMA ? 13 : 31, l(40), l(35, 2, { nota: "Uno sin arroz" }), l(116)); await confirma(id, CALMA ? 11 : 29);
id = await pide(5, CALMA ? 9 : 20, l(18, 1, { nota: "Bien picoso" }), l(19)); await confirma(id, CALMA ? 7 : 18);
id = await pide(5, CALMA ? 2 : 7, l(13)); await confirma(id, CALMA ? 1 : 6); // la Torre, de la barra
if (!CALMA) {
// la barra ya terminó y la cocina no
id = await pide(1, 6, l(112), l(32, 2, { tamano: "Grande" }), l(132, 1, { tamano: "Jarra" })); await confirma(id, 5); await termina(id, "barra", 1);
// lista para llevar
id = await pide(7, 24, l(1, 3), l(8, 2)); await confirma(id, 22); await termina(id, "cocina", 2);
id = await pide(3, 4, l(30, 1, { tamano: "Mediano", nota: "Sin cebolla" }), l(142, 2)); await confirma(id, 3);
// nueva
await pide(4, 2, l(30, 2, { tamano: "Mediano" }), l(13, 1, { nota: "Con la salsa aparte" }), l(40));
await tel("llamada", { sucursal: "cubitos", mesa: 2, codigo: mesas[2], motivo: "cuenta" });
await tel("llamada", { sucursal: "cubitos", mesa: 1, codigo: mesas[1], motivo: "mesero" }); await sql`update llamadas set created_at = now() - interval '1 minute' where motivo='cuenta'`;
}
for (const [nombre, puesto, minutos] of [["Teléfono de Juan", "mesero", 2], ["Tableta de la cocina", "cocina", 190], ["Tableta de la barra", "barra", 1560]]) await sql`insert into aparatos (sucursal, nombre, puesto, llave_hash, visto_at) values ('cubitos', ${nombre}, ${puesto}, ${"prueba-" + puesto}, now() - ${minutos + " minutes"}::interval)`;
console.log("mesa 4:", mesas[4]); await sql.end();
