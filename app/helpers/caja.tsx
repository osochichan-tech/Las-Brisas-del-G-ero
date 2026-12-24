// =============================================================================
// caja — Lo que entró hoy y la cuenta de banco, en la base de datos. Solo servidor.
//
// Lo que dice quién cobró y quién quitó cada pago nada más sale de aquí, y esto
// solo lo lee el dueño.
// =============================================================================
import { invalidateQuery } from "@floot/realtime";
import type { PagoDeHoy } from "../endpoints/admin/caja_GET.schema";
import type { Banco, Metodo } from "./cobro";
import type { Sucursal } from "./comanda";
import { db } from "./db";
import { HOY } from "./mesas";

/** Los pagos de hoy en las dos sucursales, el más reciente primero. También los que se quitaron. */
export async function pagosDeHoy(): Promise<PagoDeHoy[]> {
  const filas = await db
    .selectFrom("pagos")
    .innerJoin("mesas", "mesas.id", "pagos.mesaId")
    .select(["pagos.id", "mesas.sucursal", "mesas.numero", "pagos.metodo", "pagos.monto", "pagos.createdAt", "pagos.cobradoPor", "pagos.quitadoPor"])
    .where("pagos.createdAt", ">=", HOY)
    .orderBy("pagos.createdAt", "desc")
    .execute();
  return filas.map(({ sucursal, numero, metodo, createdAt, ...pago }) => ({
    ...pago,
    sucursal: sucursal as Sucursal,
    mesa: numero,
    metodo: metodo as Metodo,
    hora: createdAt.toISOString(),
  }));
}

/** A dónde transfieren los clientes, o null si el dueño todavía no lo pone. */
export const leerBanco = async (): Promise<Banco | null> =>
  (await db.selectFrom("cuentaBanco").select(["banco", "clabe", "titular"]).executeTakeFirst()) ?? null;

/** Siempre hay una sola: la nueva toma el lugar de la anterior. Con null se deja de ofrecer. */
export async function ponerBanco(banco: Banco | null) {
  if (!banco) return void (await db.deleteFrom("cuentaBanco").execute());
  await db
    .insertInto("cuentaBanco")
    .values(banco)
    .onConflict((c) => c.column("id").doUpdateSet({ ...banco, updatedAt: new Date() }))
    .execute();
}

/** Que la caja del dueño vuelva a leer, si la tiene abierta. Si el aviso falla no se pierde nada: ya quedó guardado. */
export const avisarCaja = () => invalidateQuery(["admin-caja"]).catch((error: unknown) => console.error("avisarCaja:", error));
