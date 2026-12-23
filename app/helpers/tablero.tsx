// =============================================================================
// tablero — Lo que ven el mesero y la cocina, y qué pasa al tocar cada botón.
//
// Son funciones puras: reciben un tablero y regresan otro, sin tocar la base ni
// la pantalla. El navegador las usa para responder al instante, sin esperar al
// internet, y el servidor para guardar exactamente lo mismo. Ver tablero.spec.
// =============================================================================
import { z } from "zod";
import { totalDe, type LineaComanda } from "./comanda";
import { OrderStatusArrayValues, type OrderStatus } from "./schema";

// Las horas van como texto ISO ("2026-12-23T19:00:00.000Z"): viajan igual por la
// API que por los avisos en vivo, y en orden alfabético quedan en orden de hora.
export type Comanda = {
  id: number;
  mesa: number;
  estado: OrderStatus;
  lineas: LineaComanda[];
  total: number;
  pedida: string;
  confirmada: string | null;
  lista: string | null;
};
export type Llamada = { id: number; mesa: number; motivo: "mesero" | "cuenta"; desde: string };

/** Lo abierto en una sucursal: ni lo cobrado ni lo cancelado aparecen. */
export type Tablero = {
  leido: string; // a qué hora se leyó de la base de datos
  mesas: { numero: number; codigo: string }[];
  comandas: Comanda[];
  llamadas: Llamada[];
};

/** Si dos avisos casi juntos llegan en desorden, se queda el que se leyó después. */
export const elMasNuevo = (antes: Tablero | undefined, ahora: Tablero): Tablero => (antes && antes.leido > ahora.leido ? antes : ahora);

// ---------- Lo que se puede hacer ----------

const id = z.number().int();
const estado = z.enum(OrderStatusArrayValues);

export const accionSchema = z.discriminatedUnion("tipo", [
  // "de" es el estado que veía quien tocó: si otra persona ya la movió, no se repite
  z.object({ tipo: z.literal("estado"), id, estado, de: estado }),
  z.object({ tipo: z.literal("corregir"), id, cantidades: z.array(z.number().int().min(0).max(50)).min(1).max(40) }),
  z.object({ tipo: z.literal("atender"), id }),
  // cobrada: false es "Deshacer"
  z.object({ tipo: z.literal("cobrar"), ids: z.array(id).min(1).max(100), cobrada: z.boolean() }),
]);
export type Accion = z.infer<typeof accionSchema>;

/** El tablero como queda después de la acción. */
export function aplicar(tablero: Tablero, accion: Accion, ahora: string): Tablero {
  const { comandas, llamadas } = tablero;
  switch (accion.tipo) {
    case "estado": {
      const movidas = comandas.map((c) =>
        c.id === accion.id && c.estado === accion.de ? { ...c, estado: accion.estado, ...horasDe(accion.estado, c, ahora) } : c,
      );
      return { ...tablero, comandas: movidas.filter((c) => c.estado !== "cancelado") };
    }
    case "corregir":
      return {
        ...tablero,
        comandas: comandas.map((c) => {
          const lineas = c.id === accion.id && corregir(c.lineas, accion.cantidades);
          return lineas ? { ...c, lineas, total: totalDe(lineas) } : c;
        }),
      };
    case "atender":
      return { ...tablero, llamadas: llamadas.filter((l) => l.id !== accion.id) };
    case "cobrar": {
      if (!accion.cobrada) return tablero; // al deshacer, las comandas que regresan las manda el servidor
      const cobradas = comandas.filter((c) => accion.ids.includes(c.id));
      const pagaron = (mesa: number) => cobradas.some((c) => c.mesa === mesa);
      return {
        ...tablero,
        comandas: comandas.filter((c) => !cobradas.includes(c)),
        llamadas: llamadas.filter((l) => !(l.motivo === "cuenta" && pagaron(l.mesa))),
      };
    }
  }
}

/** Las horas de cada paso. Deshacer borra la hora del paso que se deshizo, no las de antes.
 *  (T: en la pantalla las horas son texto y en la base de datos son Date) */
export function horasDe<T>(estado: OrderStatus, { confirmada, lista }: { confirmada: T | null; lista: T | null }, ahora: T) {
  switch (estado) {
    case "nuevo":
      return { confirmada: null, lista: null };
    case "preparando":
      return { confirmada: confirmada ?? ahora, lista: null };
    case "listo":
      return { confirmada: confirmada ?? ahora, lista: lista ?? ahora };
    default:
      return { confirmada, lista };
  }
}

/** Los renglones con otras cantidades (con 0 se quita), o null si no queda ninguno. */
export function corregir(lineas: LineaComanda[], cantidades: number[]): LineaComanda[] | null {
  if (cantidades.length !== lineas.length) return null;
  const quedan = lineas.map((l, i) => ({ ...l, qty: cantidades[i] })).filter((l) => l.qty > 0);
  return quedan.length ? quedan : null;
}

// ---------- Cómo se acomoda ----------

export type Pendiente = { tipo: "llamada"; de: Llamada } | { tipo: "lista" | "nueva"; de: Comanda };

/** Lo que el mesero tiene que hacer: quien llama, lo que se enfría y lo nuevo, de lo más viejo a lo más reciente. */
export function porAtender({ llamadas, comandas }: Tablero): Pendiente[] {
  const en = (estado: OrderStatus) => comandas.filter((c) => c.estado === estado);
  return [
    ...porHora(llamadas, (l) => l.desde).map((de) => ({ tipo: "llamada" as const, de })),
    ...porHora(en("listo"), (c) => c.lista ?? c.pedida).map((de) => ({ tipo: "lista" as const, de })),
    ...porHora(en("nuevo"), (c) => c.pedida).map((de) => ({ tipo: "nueva" as const, de })),
  ];
}

/** Lo que la cocina tiene enfrente, en el orden en que se confirmó. */
export const enCocina = ({ comandas }: Tablero) =>
  porHora(comandas.filter((c) => c.estado === "preparando"), (c) => c.confirmada ?? c.pedida);

const porHora = <T,>(lista: T[], hora: (de: T) => string): T[] =>
  [...lista].sort((a, b) => hora(a).localeCompare(hora(b)));

export type Mesa = { numero: number; codigo: string | null; comandas: Comanda[]; total: number; aviso: string | null };

/** Cada mesa con su cuenta. Si una con comandas ya no está dada de alta, también sale: alguien tiene que cobrarla. */
export function resumirMesas({ mesas, comandas, llamadas }: Tablero): Mesa[] {
  const numeros = new Set([...mesas.map((m) => m.numero), ...comandas.map((c) => c.mesa), ...llamadas.map((l) => l.mesa)]);
  return [...numeros]
    .sort((a, b) => a - b)
    .map((numero) => {
      const suyas = comandas.filter((c) => c.mesa === numero);
      return {
        numero,
        codigo: mesas.find((m) => m.numero === numero)?.codigo ?? null,
        comandas: suyas,
        total: suyas.reduce((suma, c) => suma + c.total, 0),
        aviso: avisoDe(suyas, llamadas.filter((l) => l.mesa === numero)),
      };
    });
}

// Lo más urgente de la mesa, en dos palabras
function avisoDe(comandas: Comanda[], llamadas: Llamada[]): string | null {
  const hay = (estado: OrderStatus) => comandas.some((c) => c.estado === estado);
  if (llamadas.some((l) => l.motivo === "cuenta")) return "pide la cuenta";
  if (llamadas.length) return "te llama";
  if (hay("listo")) return "listo para llevar";
  if (hay("nuevo")) return "por confirmar";
  if (hay("preparando")) return "en la cocina";
  return null;
}

// ---------- El tiempo ----------

/** Nunca negativo: el reloj de la tableta puede ir unos segundos atrasado. */
export const minutosDesde = (hora: string, ahora: number) => Math.max(0, Math.floor((ahora - Date.parse(hora)) / 60_000));

/** "12 min", "1 h 15 min" */
export function enPalabras(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  const resto = minutos % 60;
  return `${Math.floor(minutos / 60)} h${resto ? ` ${resto} min` : ""}`;
}

export function haceCuanto(hora: string, ahora: number): string {
  const minutos = minutosDesde(hora, ahora);
  return minutos < 1 ? "ahora" : `hace ${enPalabras(minutos)}`;
}
