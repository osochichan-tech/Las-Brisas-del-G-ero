// =============================================================================
// tablero — Lo que ven el mesero, la cocina y la barra, y qué pasa al tocar
// cada botón.
//
// Son funciones puras: reciben un tablero y regresan otro, sin tocar la base ni
// la pantalla. El navegador las usa para responder al instante, sin esperar al
// internet, y el servidor para guardar exactamente lo mismo. Ver tablero.spec.
// =============================================================================
import { z } from "zod";
import { totalDe, type LineaComanda } from "./comanda";
import { ESTACIONES, estacionesDe, lasDe, type Estacion } from "./estaciones";
import type { OrderStatus } from "./schema";

const AVANCE = ["preparando", "listo", "entregado"] as const satisfies OrderStatus[];

/** Lo que le toca a la cocina, o a la barra. Cada una termina a su tiempo y el mesero la lleva aparte. */
export type Parte = { estacion: Estacion; estado: (typeof AVANCE)[number]; lista: string | null };

// Las horas van como texto ISO ("2026-12-23T19:00:00.000Z"): viajan igual por la
// API que por los avisos en vivo, y en orden alfabético quedan en orden de hora.
export type Comanda = {
  id: number;
  mesa: number;
  estado: OrderStatus; // no se escribe a mano: sale de sus partes (ver estadoDe)
  partes: Parte[]; // vacío hasta que el mesero la confirma
  lineas: LineaComanda[];
  total: number;
  pedida: string;
  confirmada: string | null;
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
const paso = z.enum(AVANCE);

// En confirmar, cancelar y cobrar, false es "Deshacer"
export const accionSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("confirmar"), id, confirmada: z.boolean() }),
  // "de" es el paso que veía quien tocó: si otra persona ya la movió, no se repite
  z.object({ tipo: z.literal("parte"), id, estacion: z.enum(ESTACIONES), estado: paso, de: paso }),
  z.object({ tipo: z.literal("corregir"), id, cantidades: z.array(z.number().int().min(0).max(50)).min(1).max(40) }),
  z.object({ tipo: z.literal("cancelar"), id, cancelada: z.boolean() }),
  z.object({ tipo: z.literal("atender"), id }),
  z.object({ tipo: z.literal("cobrar"), ids: z.array(id).min(1).max(100), cobrada: z.boolean() }),
]);
export type Accion = z.infer<typeof accionSchema>;
type AccionDeComanda = Exclude<Accion, { tipo: "atender" | "cobrar" }>;

/** El tablero como queda después de la acción. */
export function aplicar(tablero: Tablero, accion: Accion, ahora: string): Tablero {
  const { comandas, llamadas } = tablero;
  switch (accion.tipo) {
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
    default: {
      const cambiadas = comandas.map((c) => (c.id === accion.id ? cambiar(c, accion, ahora) : c));
      return { ...tablero, comandas: cambiadas.filter((c) => c.estado !== "cancelado") };
    }
  }
}

/** Una comanda después de la acción. Si ya no viene al caso (otra persona se adelantó), regresa la misma. */
export function cambiar(comanda: Comanda, accion: AccionDeComanda, ahora: string): Comanda {
  const { estado, partes } = comanda;
  const con = (partes: Parte[], cambios?: Partial<Comanda>): Comanda => ({ ...comanda, ...cambios, partes, estado: estadoDe(partes) });

  if (accion.tipo === "cancelar") {
    if (accion.cancelada === (estado === "cancelado")) return comanda;
    return accion.cancelada ? { ...comanda, estado: "cancelado" } : con(partes);
  }
  if (estado === "cancelado") return comanda;

  switch (accion.tipo) {
    case "confirmar":
      if (accion.confirmada && estado === "nuevo") {
        return con(lasDe(comanda.lineas).map((estacion) => ({ estacion, estado: "preparando", lista: null })), { confirmada: ahora });
      }
      // Se deshace mientras nadie haya terminado lo suyo
      if (!accion.confirmada && partes.every((p) => p.estado === "preparando")) return con([], { confirmada: null });
      return comanda;

    case "parte": {
      const suya = partes.find((p) => p.estacion === accion.estacion && p.estado === accion.de);
      if (!suya) return comanda;
      const lista = accion.estado === "preparando" ? null : (suya.lista ?? ahora);
      return con(partes.map((p) => (p === suya ? { ...p, estado: accion.estado, lista } : p)));
    }

    case "corregir": {
      const lineas = corregir(comanda.lineas, accion.cantidades);
      if (!lineas) return comanda;
      // Si ya no queda nada de la barra, tampoco hay que esperarla
      const siguen = lasDe(lineas);
      return con(partes.filter((p) => siguen.includes(p.estacion)), { lineas, total: totalDe(lineas) });
    }
  }
}

/** Una comanda va tan avanzada como su parte más atrasada. Sin partes, falta que el mesero la confirme. */
const estadoDe = (partes: Parte[]): OrderStatus => AVANCE.find((paso) => partes.some((p) => p.estado === paso)) ?? "nuevo";

/** Los renglones con otras cantidades (con 0 se quita), o null si no queda ninguno. */
export function corregir(lineas: LineaComanda[], cantidades: number[]): LineaComanda[] | null {
  if (cantidades.length !== lineas.length) return null;
  const quedan = lineas.map((l, i) => ({ ...l, qty: cantidades[i] })).filter((l) => l.qty > 0);
  return quedan.length ? quedan : null;
}

// ---------- Cómo se acomoda ----------

/** Lo que va en ese paso, de lo más viejo a lo más nuevo. Cada comanda, con nada más los renglones de esa parte. */
export function partesEn(comandas: Comanda[], estado: Parte["estado"]): { parte: Parte; de: Comanda }[] {
  const todas = comandas.flatMap((c) =>
    c.partes
      .filter((p) => p.estado === estado)
      .map((parte) => ({ parte, de: { ...c, lineas: c.lineas.filter((l) => estacionesDe(l.name).includes(parte.estacion)) } })),
  );
  return porHora(todas, ({ parte, de }) => parte.lista ?? de.confirmada ?? de.pedida);
}

/** Lo que la cocina, o la barra, tienen enfrente. */
export const porPreparar = ({ comandas }: Tablero, estacion: Estacion): Comanda[] =>
  partesEn(comandas, "preparando").filter(({ parte }) => parte.estacion === estacion).map(({ de }) => de);

export type Pendiente = { tipo: "llamada"; de: Llamada } | { tipo: "lista"; de: Comanda; parte: Parte } | { tipo: "nueva"; de: Comanda };

/** Lo que el mesero tiene que hacer: quien llama, lo que se enfría y lo nuevo, de lo más viejo a lo más reciente. */
export const porAtender = ({ llamadas, comandas }: Tablero): Pendiente[] => [
  ...porHora(llamadas, (l) => l.desde).map((de) => ({ tipo: "llamada" as const, de })),
  ...partesEn(comandas, "listo").map((lista) => ({ tipo: "lista" as const, ...lista })),
  ...porHora(comandas.filter((c) => c.estado === "nuevo"), (c) => c.pedida).map((de) => ({ tipo: "nueva" as const, de })),
];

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

// Lo más urgente de la mesa, en pocas palabras
function avisoDe(comandas: Comanda[], llamadas: Llamada[]): string | null {
  const partes = comandas.flatMap((c) => c.partes);
  if (llamadas.some((l) => l.motivo === "cuenta")) return "pide la cuenta";
  if (llamadas.length) return "te llama";
  if (donde(partes, "listo")) return `listo en ${donde(partes, "listo")}`;
  if (comandas.some((c) => c.estado === "nuevo")) return "por confirmar";
  if (donde(partes, "preparando")) return `en ${donde(partes, "preparando")}`;
  return null;
}

/** "cocina", "barra", "cocina y barra", o "" si ninguna va en ese paso. */
export const donde = (partes: Parte[], estado: Parte["estado"]) =>
  ESTACIONES.filter((e) => partes.some((p) => p.estacion === e && p.estado === estado)).join(" y ");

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
