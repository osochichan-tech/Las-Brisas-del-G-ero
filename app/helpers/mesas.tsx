// =============================================================================
// mesas — Las mesas y sus comandas en la base de datos. Solo servidor.
// =============================================================================
import { publishQuery } from "@floot/realtime";
import { sql, type Kysely } from "kysely";
import { customAlphabet } from "nanoid";
import type { z } from "zod";
import { db } from "./db";
import { paraElTelefono, type LineaComanda, type mesaSchema, type Sucursal } from "./comanda";
import type { DB } from "./schema";
import { cambiar, type Accion, type Comanda, type Llamada, type Parte, type Tablero } from "./tablero";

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

/** Lo que hay por cobrar en una sucursal, listo para ponerle más condiciones. */
const comandasDe = (conexion: Kysely<DB>, sucursal: Sucursal) =>
  conexion
    .selectFrom("orders")
    .innerJoin("mesas", "mesas.id", "orders.mesaId")
    .select(["orders.id", "mesas.numero", "orders.status", "orders.partes", "orders.items", "orders.total", "orders.createdAt", "orders.confirmedAt"])
    .where("mesas.sucursal", "=", sucursal)
    .where("orders.paidAt", "is", null);

type Fila = Awaited<ReturnType<ReturnType<typeof comandasDe>["execute"]>>[number];

const aComanda = (fila: Fila): Comanda => ({
  id: fila.id,
  mesa: fila.numero,
  estado: fila.status,
  partes: fila.partes as Parte[],
  lineas: fila.items as LineaComanda[],
  total: fila.total,
  pedida: fila.createdAt.toISOString(),
  confirmada: fila.confirmedAt?.toISOString() ?? null,
});

export async function leerTablero(sucursal: Sucursal): Promise<Tablero> {
  // La hora se toma ANTES de leer: así el tablero con la hora más nueva siempre es el más completo
  const { rows } = await sql<{ leido: Date }>`SELECT clock_timestamp() AS leido`.execute(db);

  const [mesas, comandas, llamadas] = await Promise.all([
    db.selectFrom("mesas").select(["numero", "codigo"]).where("sucursal", "=", sucursal).where("activa", "=", true).orderBy("numero").execute(),
    comandasDe(db, sucursal)
      .where("orders.status", "!=", "cancelado")
      .where("orders.createdAt", ">=", HOY)
      .orderBy("orders.createdAt")
      .limit(200)
      .execute(),
    db
      .selectFrom("llamadas")
      .innerJoin("mesas", "mesas.id", "llamadas.mesaId")
      .select(["llamadas.id", "mesas.numero", "llamadas.motivo", "llamadas.createdAt"])
      .where("mesas.sucursal", "=", sucursal)
      .where("llamadas.atendidaAt", "is", null)
      .where("llamadas.createdAt", ">=", HOY)
      .execute(),
  ]);

  return {
    leido: rows[0].leido.toISOString(),
    mesas,
    comandas: comandas.map(aComanda),
    llamadas: llamadas.map((l) => ({ id: l.id, mesa: l.numero, motivo: l.motivo as Llamada["motivo"], desde: l.createdAt.toISOString() })),
  };
}

/** Guarda en la base lo mismo que aplicar() (en tablero) hace en la pantalla. */
export async function guardarAccion(sucursal: Sucursal, accion: Accion) {
  const mesasDeAqui = db.selectFrom("mesas").select("id").where("sucursal", "=", sucursal);

  switch (accion.tipo) {
    case "atender":
      await db.updateTable("llamadas").set({ atendidaAt: new Date() }).where("id", "=", accion.id).where("mesaId", "in", mesasDeAqui).execute();
      return;

    case "cobrar": {
      const cobradas = await db
        .updateTable("orders")
        .set({ paidAt: accion.cobrada ? new Date() : null })
        .where("id", "in", accion.ids)
        .where("mesaId", "in", mesasDeAqui)
        .returning("mesaId")
        .execute();
      if (!accion.cobrada || !cobradas.length) return;
      await db
        .updateTable("llamadas")
        .set({ atendidaAt: new Date() })
        .where("motivo", "=", "cuenta")
        .where("atendidaAt", "is", null)
        .where("mesaId", "in", cobradas.map((c) => c.mesaId!))
        .execute();
      return;
    }

    // Lo demás le pasa a una comanda: se lee, se cambia con la misma función que usa la pantalla y se guarda.
    // forUpdate() la aparta mientras tanto: si la cocina y la barra terminan a la vez, pasa una y luego la otra.
    default:
      return db.transaction().execute(async (trx) => {
        const fila = await comandasDe(trx, sucursal).where("orders.id", "=", accion.id).forUpdate("orders").executeTakeFirst();
        if (!fila) return;
        const { estado, partes, lineas, total, confirmada } = cambiar(aComanda(fila), accion, new Date().toISOString());
        await trx
          .updateTable("orders")
          .set({ status: estado, partes, items: lineas, total, confirmedAt: confirmada && new Date(confirmada) })
          .where("id", "=", accion.id)
          .execute();
      });
  }
}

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
