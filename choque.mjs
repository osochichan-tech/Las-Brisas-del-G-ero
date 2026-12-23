// La cocina y la barra terminan en el mismo instante, 20 veces: ¿se pierde alguna mitad?
import { LAB, sql } from "./aparatos.mjs";
const s = await fetch(`${LAB}/__entrar`, { redirect: "manual" }); const cookie = s.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const { default: superjson } = await import("superjson");
const toca = (accion) => fetch(`${LAB}/_api/admin/tablero`, { method: "POST", headers: { cookie, "content-type": "application/json" }, body: superjson.stringify({ sucursal: "cubitos", accion }) }).then((r) => r.status);
const codigo = (await sql`select codigo from mesas where sucursal='cubitos' and numero=6`)[0].codigo; const linea = (id) => ({ id, cantidad: 1, tamano: null, opcion: null, nota: "" });
// Se piden como los pide el teléfono; de 5 en 5 para no topar con el límite de pedidos por mesa
const ids = []; for (let i = 0; i < 20; i++) { const r = await fetch(`${LAB}/_api/mesa/pedido`, { method: "POST", headers: { origin: "http://localhost:8765" }, body: JSON.stringify({ sucursal: "cubitos", mesa: 6, codigo, folio: crypto.randomUUID(), lineas: [linea(13), linea(1)] }) }); const d = await r.json(); if (!r.ok) { console.log(JSON.stringify(d)); break; } ids.push(d.pedido); await sql`update orders set created_at = now() - interval '20 minutes' where id = ${d.pedido}`; }
const st = await Promise.all(ids.map((id) => toca({ tipo: "confirmar", id, confirmada: true }))); console.log("confirmadas:", st.filter((x) => x === 200).length);
await Promise.all(ids.flatMap((id) => ["cocina", "barra"].map((estacion) => toca({ tipo: "parte", id, estacion, estado: "listo", de: "preparando" }))));
const filas = await sql`select id, status, partes from orders where id = any(${ids})`; const bien = filas.filter((f) => f.status === "listo" && f.partes.every((p) => p.estado === "listo")).length;
console.log(`${bien === ids.length ? "✓" : "✗"} ${bien} de ${ids.length} con las dos partes listas`); await sql`delete from orders where id = any(${ids})`; await sql.end();
