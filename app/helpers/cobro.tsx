// =============================================================================
// cobro — Las cuentas de la cuenta: con cuánto pagan, cuánto le toca a cada
// quien y si una CLABE está bien escrita.
//
// Todo va en pesos enteros, como en la carta: los centavos son la forma más fácil
// de que una suma no cuadre (en JavaScript, 0.1 + 0.2 no da 0.3).
// Son funciones puras (reciben datos, regresan datos): ver cobro.spec.
// =============================================================================
import { z } from "zod";
import { pesos, type LineaComanda } from "./comanda";

export const METODOS = {
  efectivo: "Efectivo",
  terminal: "Tarjeta",
  transferencia: "Transferencia",
  enlinea: "Tarjeta desde el celular",
} as const;
export type Metodo = keyof typeof METODOS;

/** Las que anota una persona del restaurante. La otra la confirma la empresa de cobros. */
export const DE_MANO = ["efectivo", "terminal", "transferencia"] as const satisfies Metodo[];
export type DeMano = (typeof DE_MANO)[number];

// El id lo inventa quien cobra: si el internet falla y se manda dos veces, se guarda una (como el folio de los pedidos)
export type Pago = { id: string; mesa: number; metodo: Metodo; monto: number; hora: string };

export const sumar = (pagos: { monto: number }[]) => pagos.reduce((suma, p) => suma + p.monto, 0);

/** Con cuánto puede pagar en efectivo, además de justo: los billetes que completan esa cantidad
 *  y, si el cliente ya dijo con cuánto, también ese. */
export function billetes(monto: number, dijo: number | null = null): number[] {
  const redondeos = [50, 100, 500, 1000].map((billete) => Math.ceil(monto / billete) * billete);
  const propuestas = [...new Set(redondeos)].filter((n) => n > monto).slice(0, 3);
  if (dijo && dijo > monto && !propuestas.includes(dijo)) propuestas.push(dijo);
  return propuestas.sort((a, b) => a - b);
}

/** Lo que paga el siguiente si lo que falta se reparte parejo. Se redondea para arriba; el último pone lo que quede. */
export const tocaA = (falta: number, entre: number) => Math.ceil(falta / entre);

/** Lo que dijo el cliente en su teléfono, en palabras para quien lo va a atender. */
export function queLlevar({ como, con }: { como: Metodo | null; con: number | null }, falta: number): string | null {
  if (falta <= 0) return null; // ya dieron de más: hay que regresarles, no cobrarles
  switch (como) {
    case "efectivo":
      if (con === falta) return "Paga justo, en efectivo";
      return con && con > falta ? `Paga con ${pesos(con)}, son ${pesos(con - falta)} de cambio` : "Paga en efectivo";
    case "terminal":
      return "Paga con tarjeta: hace falta la terminal";
    case "transferencia":
      return "Dice que ya transfirió: revisa la app del banco";
    default:
      return null;
  }
}

/** Cuánto entró por cada forma de pago. */
export function porMetodo(cobros: { metodo: Metodo; monto: number }[]): Record<Metodo, number> {
  const suma = { efectivo: 0, terminal: 0, transferencia: 0, enlinea: 0 };
  for (const { metodo, monto } of cobros) suma[metodo] += monto;
  return suma;
}

/** Todo lo que pidió la mesa, con lo repetido en un solo renglón. */
export function juntar(lineas: LineaComanda[]): LineaComanda[] {
  const cuenta = new Map<string, LineaComanda>();
  for (const linea of lineas) {
    const clave = [linea.name, linea.size, linea.price].join("|");
    const ya = cuenta.get(clave);
    cuenta.set(clave, { ...linea, note: "", qty: linea.qty + (ya?.qty ?? 0) });
  }
  return [...cuenta.values()];
}

// ---------- La CLABE (la cuenta de banco para recibir transferencias) ----------

export const limpiarClabe = (escrita: string) => escrita.replace(/[\s-]/g, "");

/** Son 18 números y el último sale de los otros 17: si te equivocas en uno, no cuadra.
 *  Sirve para no mandar el dinero de los clientes a una cuenta que no es. */
export function clabeBien(clabe: string): boolean {
  if (!/^\d{18}$/.test(clabe)) return false;
  const suma = [...clabe.slice(0, 17)].reduce((total, numero, i) => total + ((Number(numero) * [3, 7, 1][i % 3]) % 10), 0);
  return (10 - (suma % 10)) % 10 === Number(clabe[17]);
}

/** "032180000118359719" → "032 180 000 118 359 719" */
export const enGrupos = (clabe: string) => clabe.replace(/(\d{3})(?=\d)/g, "$1 ");

/** A dónde transfieren los clientes. Solo lo cambia el dueño, desde su cuenta. */
export const bancoSchema = z.object({
  banco: z.string().trim().min(2).max(40),
  clabe: z.string().transform(limpiarClabe).refine(clabeBien),
  titular: z.string().trim().min(3).max(60),
});
export type Banco = z.infer<typeof bancoSchema>;
