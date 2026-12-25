// El restaurante de mentiras: las mesas, los aparatos vinculados y lo que hace cada quien por la API.
// Lo comparten pagos.mjs (solo la API) y cobro.mjs (con navegadores).
import { createHash, randomBytes, randomUUID } from "node:crypto";
import superjson from "superjson";
import { LAB, sql } from "./aparatos.mjs";

// ---------- Quién llama ----------

export const DUENO = (await fetch(`${LAB}/__entrar`)).headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
for (const [sucursal, cuantas] of [["cubitos", 7], ["plutarco", 16]]) await fetch(`${LAB}/_api/admin/codigos`, { method: "POST", headers: { cookie: DUENO }, body: superjson.stringify({ sucursal, cuantas }) });
await sql`truncate aparatos restart identity`;
export async function vinculado(puesto, nombre, sucursal = "cubitos") {
  const llave = randomBytes(32).toString("base64url");
  await sql`insert into aparatos (sucursal, puesto, nombre, llave_hash) values (${sucursal}, ${puesto}, ${nombre}, ${createHash("sha256").update(llave).digest("hex")})`;
  return `brisas_aparato=${llave}`;
}
export const MESERO = await vinculado("mesero", "Teléfono de Juan");
export const BARRA = await vinculado("barra", "Tableta de la barra");
export const COCINA = await vinculado("cocina", "Tableta de la cocina");
export const OTRA_BARRA = await vinculado("barra", "Barra de Plutarco", "plutarco");
export const NADIE = "";

export async function api(quien, metodo, ruta, cuerpo, encabezados = {}) {
  const r = await fetch(`${LAB}/_api/${ruta}`, { method: metodo, headers: { cookie: quien, ...encabezados }, ...(cuerpo !== undefined && { body: superjson.stringify(cuerpo) }) });
  return { status: r.status, datos: superjson.parse(await r.text()) };
}
export const toca = (quien, accion, sucursal = "cubitos") => api(quien, "POST", "admin/tablero", { sucursal, accion });
export const tablero = async (sucursal = "cubitos") => (await api(DUENO, "GET", `admin/tablero?sucursal=${sucursal}`)).datos;
export const caja = async () => (await api(DUENO, "GET", "admin/caja")).datos;

export const paga = (mesa, monto, metodo = "efectivo", id = randomUUID()) => ({ tipo: "pagar", id, mesa, metodo, monto });
export const quita = (id) => ({ tipo: "quitarPago", id });
export const YA_HAY_OTRA_CUENTA = "En esa mesa ya hay otra cuenta abierta. Quita el pago cuando la cobren.";
export const YA_PASO_RATO = "Esa cuenta se cobró hace más de 15 minutos. Ahora solo el dueño la puede regresar, desde su caja.";

// ---------- El teléfono de una mesa ----------

export const codigos = Object.fromEntries((await sql`select sucursal, numero, codigo from mesas`).map((m) => [`${m.sucursal} ${m.numero}`, m.codigo]));
export const enLa = (mesa, sucursal = "cubitos") => ({ sucursal, mesa, codigo: codigos[`${sucursal} ${mesa}`] });
export async function tel(ruta, cuerpo, origin = "http://localhost:8765") {
  const r = await fetch(`${LAB}/_api/mesa/${ruta}`, { headers: { origin }, ...(cuerpo && { method: "POST", body: JSON.stringify(cuerpo) }) });
  return { status: r.status, datos: await r.json().catch(() => null) };
}
export const cuenta = async (mesa, sucursal) => (await tel(`cuenta?${new URLSearchParams(enLa(mesa, sucursal))}`)).datos;
export const llama = (mesa, motivo, pago = {}) => tel("llamada", { ...enLa(mesa), motivo, ...pago });

export const TORRE = 13, CERVEZA = 142, EMPANADA = 1; // $260, $48 y $48
/** Pide desde la mesa: pide(4, [TORRE, 1], [CERVEZA, 2]) → { id, folio, total } */
export async function pide(mesa, ...platillos) {
  const folio = randomUUID();
  const lineas = platillos.map(([id, cantidad]) => ({ id, cantidad, tamano: null, opcion: null, nota: "" }));
  const { status, datos } = await tel("pedido", { ...enLa(mesa), folio, lineas });
  if (status !== 200) throw new Error(`pedido: ${status} ${JSON.stringify(datos)}`);
  return { id: datos.pedido, folio, total: datos.total };
}
export const estaciones = async (id) => (await sql`select partes from orders where id = ${id}`)[0].partes.map((p) => p.estacion);
export const parte = (id, estacion, de, estado) => ({ tipo: "parte", id, estacion, de, estado });
export async function sirve({ id }) {
  await toca(DUENO, { tipo: "confirmar", id, confirmada: true });
  for (const estacion of await estaciones(id)) for (const [de, a] of [["preparando", "listo"], ["listo", "entregado"]]) await toca(DUENO, parte(id, estacion, de, a));
}
/** Una mesa que ya comió. */
export async function comio(mesa, ...platillos) {
  const pedido = await pide(mesa, ...platillos);
  await sirve(pedido);
  return pedido;
}

// ---------- La base ----------

export const limpia = () => sql`truncate orders, llamadas, pagos, cuenta_banco restart identity cascade`;
export const pagosDe = (mesa) => sql`select p.*, p.cerrado_at is not null as cerrado, p.quitado_at is not null as quitado from pagos p join mesas m on m.id = p.mesa_id where m.numero = ${mesa} and m.sucursal = 'cubitos' order by p.created_at`;
/** Las cuentas cerradas en las que lo que se pagó no es exactamente lo que se pidió. Siempre debe salir vacío. */
export const descuadres = () => sql`
    select * from (select mesa_id, paid_at as hora, sum(total)::int as pidieron from orders where paid_at is not null group by 1, 2) c
    full join (select mesa_id, cerrado_at as hora, sum(monto)::int as pagaron from pagos where cerrado_at is not null and quitado_at is null group by 1, 2) p using (mesa_id, hora)
    where c.pidieron is distinct from p.pagaron`;
