// =============================================================================
// cuentaDelCliente — Lo que el teléfono de una mesa manda y recibe para pagar.
//
// El teléfono solo pregunta y pide. Quien dice "ya está pagada" es el
// restaurante, cuando alguien recibe el dinero: si lo pudiera decir el teléfono,
// bastaría un toque para irse sin pagar.
// Son funciones puras (reciben datos, regresan datos): ver cuentaDelCliente.spec.
// =============================================================================
import { z } from "zod";
import { DE_MANO, juntar, sumar, type Banco, type Metodo } from "./cobro";
import { mesaSchema, paraElTelefono } from "./comanda";
import { resumirMesas, type Tablero } from "./tablero";

/** "Llamar al mesero" o "La cuenta, por favor", con cómo van a pagar si ya lo dijeron. */
export const llamadaSchema = mesaSchema.extend({
  motivo: z.enum(["mesero", "cuenta"]),
  como: z.enum(DE_MANO).nullable().default(null),
  con: z.number().int().min(1).max(100_000).nullable().default(null),
});

export type CuentaDelCliente = {
  falta: number;
  pagado: number; // lo que ya dieron o, si ya no falta nada, lo que se pagó por la última cuenta de la mesa
  lineas: ReturnType<typeof paraElTelefono>;
  pedida: { como: Metodo | null; con: number | null } | null;
  transferencia: Banco | null; // null: no hay nada que pagar, o el dueño todavía no pone su cuenta de banco
  enLinea: boolean;
};

export function cuentaDelCliente(tablero: Tablero, numero: number, { banco, enLinea }: { banco: Banco | null; enLinea: boolean }): CuentaDelCliente {
  const mesa = resumirMesas(tablero).find((m) => m.numero === numero);
  const porPagar = mesa?.comandas.filter((c) => !c.pagada) ?? [];
  const falta = Math.max(0, mesa?.falta ?? 0);
  const ultima = tablero.cobradas.find((c) => c.mesa === numero);
  return {
    falta,
    pagado: mesa && porPagar.length ? mesa.total - falta : sumar(ultima?.pagos ?? []),
    lineas: paraElTelefono(juntar(porPagar.flatMap((c) => c.lineas))),
    pedida: mesa?.cuenta ? { como: mesa.cuenta.como, con: mesa.cuenta.con } : null,
    transferencia: falta > 0 ? banco : null, // trae el nombre de una persona: solo la ve quien va a pagar
    enLinea,
  };
}
