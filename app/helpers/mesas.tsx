// =============================================================================
// mesas — Las mesas, sus comandas y sus pagos en la base de datos. Solo servidor.
//
// Aquí no se decide qué pasa al tocar cada botón: eso está en tablero, con las
// mismas funciones que usan las pantallas. Esto lee cómo está la mesa, aplica la
// regla y guarda lo que cambió.
// =============================================================================
import { publishQuery } from "@floot/realtime";
import { sql, type ExpressionBuilder, type Kysely } from "kysely";
import { customAlphabet } from "nanoid";
import type { z } from "zod";
import type { Metodo, Pago } from "./cobro";
import { paraElTelefono, type LineaComanda, type mesaSchema, type Sucursal } from "./comanda";
import { db } from "./db";
import type { Quien } from "./puestos";
import type { DB } from "./schema";
import {
  aplicarCompleto, CUANTAS_COBRADAS, debeAlgo, YA_HAY_OTRA_CUENTA, YA_PASO_RATO, yaPasoRato,
  type Accion, type Cobrada, type Comanda, type Llamada, type Parte, type Tablero,
} from "./tablero";

type Conexion = Kysely<DB>; // la base, o una transacción

/** Cuándo empezó hoy en Pachuca. Lo de ayer que nadie marcó como cobrado ya no estorba. */
export const HOY = sql<Date>`date_trunc('day', now() AT TIME ZONE 'America/Mexico_City') AT TIME ZONE 'America/Mexico_City'`;

/** La mesa del QR, solo si el código es el suyo y la mesa sigue en uso. */
export const buscarMesa = ({ sucursal, mesa, codigo }: z.infer<typeof mesaSchema>) =>
  db
    .selectFrom("mesas")
    .select("id")
    .where("sucursal", "=", sucursal)
    .where("numero", "=", mesa)
    .where("codigo", "=", codigo)
    .where("activa", "=", true)
    .executeTakeFirst();

/** La comanda como la espera el teléfono. El folio es un número imposible de adivinar: quien lo tiene, la mandó. */
export async function comandaConFolio(folio: string) {
  const fila = await db.selectFrom("orders").select(["id", "createdAt", "total", "items"]).where("folio", "=", folio).executeTakeFirst();
  return fila && { pedido: fila.id, hora: fila.createdAt, total: fila.total, lineas: paraElTelefono(fila.items as LineaComanda[]) };
}

// ---------- Leer ----------

/** Lo de hoy en una sucursal o, si se dice cuál, en una sola mesa. */
export const leerTablero = (sucursal: Sucursal, mesa?: number): Promise<Tablero> => leer(db, { sucursal, mesa });

/** cerradas: también las comandas que ya no salen en ninguna pantalla, las canceladas y las que ya se pagaron y se entregaron. */
async function leer(conexion: Conexion, { sucursal, mesa, cerradas = false }: { sucursal: Sucursal; mesa?: number; cerradas?: boolean }): Promise<Tablero> {
  const deAqui = { "mesas.sucursal": sucursal, "mesas.numero": mesa }; // sin mesa, son todas

  // La hora se toma ANTES de leer: así el tablero con la hora más nueva siempre es el más completo
  const { rows } = await sql<{ leido: Date }>`SELECT clock_timestamp() AS leido`.execute(conexion);

  const [mesas, comandas, llamadas, pagos] = await Promise.all([
    conexion
      .selectFrom("mesas")
      .select(["numero", "codigo"])
      .where((eb) => eb.and(deAqui))
      .where("activa", "=", true)
      .orderBy("numero")
      .execute(),
    conexion
      .selectFrom("orders")
      .innerJoin("mesas", "mesas.id", "orders.mesaId")
      .select(["orders.id", "mesas.numero", "orders.status", "orders.partes", "orders.items", "orders.total", "orders.createdAt", "orders.confirmedAt", "orders.paidAt"])
      .where((eb) => eb.and(deAqui))
      .where("orders.createdAt", ">=", HOY)
      .$if(!cerradas, (q) => q.where("orders.status", "!=", "cancelado").where((eb) => eb.or([eb("orders.paidAt", "is", null), eb("orders.status", "!=", "entregado")])))
      .orderBy("orders.createdAt")
      .limit(200)
      .execute(),
    conexion
      .selectFrom("llamadas")
      .innerJoin("mesas", "mesas.id", "llamadas.mesaId")
      .select(["llamadas.id", "mesas.numero", "llamadas.motivo", "llamadas.como", "llamadas.con", "llamadas.vistaAt", "llamadas.createdAt"])
      .where((eb) => eb.and(deAqui))
      .where("llamadas.atendidaAt", "is", null)
      .where("llamadas.createdAt", ">=", HOY)
      .execute(),
    conexion
      .selectFrom("pagos")
      .innerJoin("mesas", "mesas.id", "pagos.mesaId")
      .select(["pagos.id", "mesas.numero", "pagos.metodo", "pagos.monto", "pagos.createdAt", "pagos.cerradoAt"])
      .where((eb) => eb.and(deAqui))
      .where("pagos.createdAt", ">=", HOY)
      .where("pagos.quitadoAt", "is", null)
      .orderBy("pagos.createdAt")
      .execute(),
  ]);

  return {
    leido: rows[0].leido.toISOString(),
    mesas,
    comandas: comandas.map(
      (c): Comanda => ({
        id: c.id,
        mesa: c.numero,
        estado: c.status,
        partes: c.partes as Parte[],
        lineas: c.items as LineaComanda[],
        total: c.total,
        pedida: c.createdAt.toISOString(),
        confirmada: c.confirmedAt?.toISOString() ?? null,
        pagada: c.paidAt !== null,
      }),
    ),
    llamadas: llamadas.map(
      (l): Llamada => ({
        id: l.id,
        mesa: l.numero,
        motivo: l.motivo as Llamada["motivo"],
        desde: l.createdAt.toISOString(),
        vista: l.vistaAt !== null,
        como: l.como as Metodo | null,
        con: l.con,
      }),
    ),
    pagos: pagos.filter((p) => !p.cerradoAt).map(aPago),
    cobradas: ultimasCuentas(pagos),
  };
}

type FilaDePago = { id: string; numero: number; metodo: string; monto: number; createdAt: Date; cerradoAt: Date | null };

const aPago = (p: FilaDePago): Pago => ({ id: p.id, mesa: p.numero, metodo: p.metodo as Metodo, monto: p.monto, hora: p.createdAt.toISOString() });

/** Los pagos de una misma mesa que se cerraron a la misma hora son de la misma cuenta. */
function ultimasCuentas(pagos: FilaDePago[]): Cobrada[] {
  const cuentas = new Map<string, Cobrada>();
  for (const pago of pagos) {
    if (!pago.cerradoAt) continue;
    const hora = pago.cerradoAt.toISOString();
    const clave = `${pago.numero} ${hora}`;
    const cuenta = cuentas.get(clave) ?? { mesa: pago.numero, hora, pagos: [] };
    cuentas.set(clave, { ...cuenta, pagos: [...cuenta.pagos, aPago(pago)] });
  }
  return [...cuentas.values()].sort((a, b) => b.hora.localeCompare(a.hora)).slice(0, CUANTAS_COBRADAS);
}

// ---------- Guardar ----------

/** Quién tocó el botón. El nombre se guarda con cada pago. */
type Autor = { quien: Quien; nombre: string };

/** Guarda lo que alguien tocó. Regresa null o, si no se puede, por qué: ese texto lo lee la persona. */
export const guardarAccion = (sucursal: Sucursal, accion: Accion, { quien, nombre }: Autor): Promise<string | null> =>
  // Una transacción es todo o nada: si algo falla a la mitad, la base queda como estaba
  db.transaction().execute(async (trx) => {
    // forUpdate() aparta la mesa mientras tanto. Si dos personas cobran a la vez pasa una y luego la otra, que ya ve
    // lo que hizo la primera. Si en ese momento llega otro pedido también espera: así nunca se da por pagado.
    const mesa = await trx.selectFrom("mesas").select(["id", "numero"]).where("sucursal", "=", sucursal).where(esLaMesaDe(accion)).forUpdate().executeTakeFirst();
    if (!mesa) return null; // es de otra sucursal, o ya no existe

    // El mismo pago, mandado otra vez porque falló el internet. Aunque ya lo hayan quitado: no debe revivir
    if (accion.tipo === "pagar" && (await trx.selectFrom("pagos").select("id").where("id", "=", accion.id).executeTakeFirst())) return null;

    if (accion.tipo === "quitarPago") {
      const porQueNo = await reabrir(trx, sucursal, mesa, accion.id, quien);
      if (porQueNo) return porQueNo;
    }

    const antes = await leer(trx, { sucursal, mesa: mesa.numero, cerradas: true });
    await guardarCambios(trx, mesa.id, antes, aplicarCompleto(antes, accion, antes.leido), nombre);
    return null;
  });

/** De qué mesa es lo que se tocó. */
const esLaMesaDe = (accion: Accion) => (eb: ExpressionBuilder<DB, "mesas">) => {
  switch (accion.tipo) {
    case "pagar":
    case "pedirCuenta":
      return eb("numero", "=", accion.mesa);
    case "quitarPago":
      return eb("id", "in", eb.selectFrom("pagos").select("mesaId").where("pagos.id", "=", accion.id));
    case "atender":
      return eb("id", "in", eb.selectFrom("llamadas").select("mesaId").where("llamadas.id", "=", accion.id));
    default:
      return eb("id", "in", eb.selectFrom("orders").select("mesaId").where("orders.id", "=", accion.id).$narrowType<{ mesaId: number }>());
  }
};

/** Para quitar un pago de una cuenta ya cerrada, antes hay que dejarla como estaba. Regresa por qué no, si no se puede. */
async function reabrir(trx: Conexion, sucursal: Sucursal, mesa: { id: number; numero: number }, id: string, quien: Quien): Promise<string | null> {
  const pago = await trx
    .selectFrom("pagos")
    .select("cerradoAt")
    .where("id", "=", id)
    .where("metodo", "!=", "enlinea") // ese dinero solo lo puede regresar la empresa de cobros
    .where("createdAt", ">=", HOY)
    .executeTakeFirst();
  if (!pago?.cerradoAt) return null; // la cuenta sigue abierta (o ese pago no se quita aquí)

  const ahora = await leer(trx, { sucursal, mesa: mesa.numero });
  if (debeAlgo(ahora, mesa.numero)) return YA_HAY_OTRA_CUENTA;
  if (quien !== "dueño" && yaPasoRato(pago.cerradoAt.toISOString(), Date.parse(ahora.leido))) return YA_PASO_RATO;

  // Todo lo que se cerró junto lleva la misma hora
  await trx.updateTable("orders").set({ paidAt: null }).where("mesaId", "=", mesa.id).where("paidAt", "=", pago.cerradoAt).execute();
  await trx.updateTable("pagos").set({ cerradoAt: null }).where("mesaId", "=", mesa.id).where("cerradoAt", "=", pago.cerradoAt).execute();
  // Si mientras tanto volvieron a pedir la cuenta, se queda la nueva
  await sql`
    UPDATE llamadas SET atendida_at = NULL
    WHERE mesa_id = ${mesa.id} AND motivo = 'cuenta' AND atendida_at = ${pago.cerradoAt}
      AND NOT EXISTS (SELECT 1 FROM llamadas otra WHERE otra.mesa_id = ${mesa.id} AND otra.motivo = 'cuenta' AND otra.atendida_at IS NULL)`.execute(trx);
  return null;
}

/** Guarda en qué cambió una mesa: compara cómo estaba con cómo queda, y toca nada más lo que es distinto. */
async function guardarCambios(trx: Conexion, mesaId: number, antes: Tablero, queda: Tablero, nombre: string) {
  const hora = new Date(antes.leido); // una sola para todo: así se sabe qué se cerró junto
  const esta = (lista: { id: number | string }[], id: number | string) => lista.some((x) => x.id === id);

  for (const comanda of queda.comandas) {
    const era = antes.comandas.find((c) => c.id === comanda.id);
    if (comanda === era) continue;
    const { estado, partes, lineas, total, confirmada, pagada } = comanda;
    await trx
      .updateTable("orders")
      .set({ status: estado, partes, items: lineas, total, confirmedAt: confirmada && new Date(confirmada), ...(pagada && !era?.pagada && { paidAt: hora }) })
      .where("id", "=", comanda.id)
      .execute();
  }

  for (const llamada of queda.llamadas) {
    const era = antes.llamadas.find((l) => l.id === llamada.id);
    if (!era) await anotarLlamada(mesaId, llamada, trx);
    else if (llamada.vista && !era.vista) await trx.updateTable("llamadas").set({ vistaAt: hora }).where("id", "=", llamada.id).execute();
  }
  const atendidas = antes.llamadas.filter((l) => !esta(queda.llamadas, l.id)).map((l) => l.id);
  if (atendidas.length) await trx.updateTable("llamadas").set({ atendidaAt: hora }).where("id", "in", atendidas).execute();

  const completos = queda.cobradas.find((c) => !antes.cobradas.includes(c))?.pagos ?? []; // los de la cuenta que se acaba de cerrar
  const siguen = [...queda.pagos, ...completos];
  for (const { id, metodo, monto } of siguen.filter((p) => !esta(antes.pagos, p.id))) {
    await trx.insertInto("pagos").values({ id, mesaId, metodo, monto, cobradoPor: nombre, createdAt: hora }).execute();
  }
  if (completos.length) await trx.updateTable("pagos").set({ cerradoAt: hora }).where("id", "in", completos.map((p) => p.id)).execute();
  const quitados = antes.pagos.filter((p) => !esta(siguen, p.id)).map((p) => p.id);
  if (quitados.length) await trx.updateTable("pagos").set({ quitadoAt: hora, quitadoPor: nombre }).where("id", "in", quitados).execute();
}

/** Una mesa llama. Si ya estaba llamando no se repite: vale lo último que dijo, y no pierde su lugar en la fila. */
export const anotarLlamada = (mesaId: number, { motivo, como, con, vista = false }: Pick<Llamada, "motivo" | "como" | "con"> & { vista?: boolean }, conexion: Conexion = db) =>
  // FOR KEY SHARE: primero espera su turno en la mesa, igual que guardarAccion. Si cada quien apartara las cosas en
  // distinto orden, el mesero y el cliente se podrían quedar esperando uno al otro
  sql`
    INSERT INTO llamadas (mesa_id, motivo, como, con, vista_at)
    SELECT id, ${motivo}, ${como}, ${con}, ${vista ? sql`now()` : null} FROM mesas WHERE id = ${mesaId} FOR KEY SHARE
    ON CONFLICT (mesa_id, motivo) WHERE atendida_at IS NULL DO UPDATE SET
      como = EXCLUDED.como,
      con = EXCLUDED.con,
      vista_at = EXCLUDED.vista_at,
      created_at = CASE WHEN llamadas.created_at < ${HOY} THEN now() ELSE llamadas.created_at END`.execute(conexion); // la que se quedó abierta ayer empieza de nuevo

/** Le manda el tablero nuevo a las pantallas de esa sucursal, para que ninguna tenga que estar preguntando,
 *  y lo regresa para quien tocó el botón. */
export async function avisarPantallas(sucursal: Sucursal): Promise<Tablero> {
  const tablero = await leerTablero(sucursal);
  // Si el aviso falla no se pierde nada: ya quedó guardado, y las pantallas lo piden al reconectarse
  await publishQuery(["tablero", sucursal], tablero).catch((error: unknown) => console.error("avisarPantallas:", error));
  return tablero;
}

// ---------- Los códigos QR ----------

// Sin 0/o ni 1/l/i: si alguien lo tiene que leer en voz alta, no se confunde.
// Con 6 letras hay casi 900 millones de códigos; adivinar el de una mesa no es negocio.
const codigoNuevo = customAlphabet("23456789abcdefghjkmnpqrstuvwxyz", 6);

/** Deja en uso las mesas del 1 al que se diga. Las que ya existían conservan su código (y su QR impreso). */
export async function ponerMesas(sucursal: Sucursal, cuantas: number) {
  await db.transaction().execute(async (trx) => {
    await trx
      .insertInto("mesas")
      .values(Array.from({ length: cuantas }, (_, i) => ({ sucursal, numero: i + 1, codigo: codigoNuevo() })))
      .onConflict((c) => c.columns(["sucursal", "numero"]).doUpdateSet({ activa: true }))
      .execute();
    await trx.updateTable("mesas").set({ activa: false }).where("sucursal", "=", sucursal).where("numero", ">", cuantas).execute();
  });
}

/** Un código nuevo para esa mesa: el QR de antes deja de servir. */
export async function cambiarCodigo(sucursal: Sucursal, numero: number) {
  await db.updateTable("mesas").set({ codigo: codigoNuevo() }).where("sucursal", "=", sucursal).where("numero", "=", numero).execute();
}
