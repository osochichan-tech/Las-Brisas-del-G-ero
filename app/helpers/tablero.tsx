// =============================================================================
// tablero — Lo que ven el mesero, la cocina y la barra, y qué pasa al tocar
// cada botón.
//
// Son funciones puras: reciben un tablero y regresan otro, sin tocar la base ni
// la pantalla. El navegador las usa para responder al instante, sin esperar al
// internet, y el servidor para guardar exactamente lo mismo. Ver tablero.spec.
// =============================================================================
import { z } from "zod";
import { DE_MANO, sumar, type Metodo, type Pago } from "./cobro";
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
  pagada: boolean; // si pagaron antes de que les llevaran todo, sigue aquí hasta que se entrega
};

export type Llamada = {
  id: number;
  mesa: number;
  motivo: "mesero" | "cuenta" | "pagada"; // pagada: lo hicieron desde su celular, sin que nadie les cobrara
  desde: string;
  vista: boolean; // ya le dijeron "Ya voy", pero la cuenta no se quita hasta que la paguen
  como: Metodo | null; // cómo va a pagar, si lo dijo
  con: number | null; // con cuánto, si es en efectivo
};
/** Una cuenta ya cerrada, por si hay que regresarla. */
export type Cobrada = { mesa: number; hora: string; pagos: Pago[] };
export const CUANTAS_COBRADAS = 5; // las que se quedan a la vista

/** Lo abierto en una sucursal. Lo cancelado no aparece, ni lo que ya se pagó y se entregó. */
export type Tablero = {
  leido: string; // a qué hora se leyó de la base de datos
  mesas: { numero: number; codigo: string }[];
  comandas: Comanda[];
  llamadas: Llamada[];
  pagos: Pago[]; // los de las cuentas que todavía no se completan
  cobradas: Cobrada[]; // las últimas, la más reciente primero
};

/** Si dos avisos casi juntos llegan en desorden, se queda el que se leyó después. */
export const elMasNuevo = (antes: Tablero | undefined, ahora: Tablero): Tablero => (antes && antes.leido > ahora.leido ? antes : ahora);

// ---------- Lo que se puede hacer ----------

const id = z.number().int();
const mesa = z.number().int().min(1).max(99);
const paso = z.enum(AVANCE);

// En confirmar, cancelar y pedirCuenta, false es "Deshacer"
export const accionSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("confirmar"), id, confirmada: z.boolean() }),
  // "de" es el paso que veía quien tocó: si otra persona ya la movió, no se repite
  z.object({ tipo: z.literal("parte"), id, estacion: z.enum(ESTACIONES), estado: paso, de: paso }),
  z.object({ tipo: z.literal("corregir"), id, cantidades: z.array(z.number().int().min(0).max(50)).min(1).max(40) }),
  z.object({ tipo: z.literal("cancelar"), id, cancelada: z.boolean() }),
  z.object({ tipo: z.literal("atender"), id }),
  z.object({ tipo: z.literal("pedirCuenta"), mesa, pedida: z.boolean() }), // si se la pidieron de palabra al mesero
  // El monto puede ser nada más una parte: así pagan entre varios
  z.object({ tipo: z.literal("pagar"), id: z.uuid(), mesa, metodo: z.enum(DE_MANO), monto: z.number().int().min(1).max(100_000) }),
  z.object({ tipo: z.literal("quitarPago"), id: z.uuid() }),
]);
export type Accion = z.infer<typeof accionSchema>;
type AccionDeComanda = Exclude<Accion, { tipo: "atender" | "pedirCuenta" | "pagar" | "quitarPago" }>;

/** El tablero como queda después de la acción, para verlo en la pantalla: nada más lo que sigue abierto. */
export const aplicar = (tablero: Tablero, accion: Accion, ahora: string): Tablero => soloLoAbierto(tablero, aplicarCompleto(tablero, accion, ahora));

/** Igual, pero todavía con lo que se acaba de pagar o de cancelar: el servidor tiene que guardar cómo quedó. */
export function aplicarCompleto(tablero: Tablero, accion: Accion, ahora: string): Tablero {
  const { comandas, llamadas, pagos, cobradas } = tablero;
  switch (accion.tipo) {
    case "atender": {
      // La cuenta no se va con "Ya voy": espera en la barra hasta que la paguen
      const espera = (l: Llamada) => l.motivo === "cuenta" && debeAlgo(tablero, l.mesa);
      return { ...tablero, llamadas: llamadas.flatMap((l) => (l.id !== accion.id ? l : espera(l) ? { ...l, vista: true } : [])) };
    }

    case "pedirCuenta": {
      const suya = llamadas.find((l) => l.mesa === accion.mesa && l.motivo === "cuenta");
      if (!accion.pedida) return { ...tablero, llamadas: llamadas.filter((l) => l !== suya) };
      if (suya || !debeAlgo(tablero, accion.mesa)) return tablero;
      // vista: quien la manda ya sabe, no hay que avisarle. El número es prestado, mientras el servidor le pone el suyo
      const nueva: Llamada = { id: -accion.mesa, mesa: accion.mesa, motivo: "cuenta", desde: ahora, vista: true, como: null, con: null };
      return { ...tablero, llamadas: [...llamadas, nueva] };
    }

    case "pagar": {
      const { id, mesa, metodo, monto } = accion;
      return conPago(tablero, { id, mesa, metodo, monto, hora: ahora });
    }

    case "quitarPago": {
      // Lo que pagaron desde el celular no se quita aquí: ese dinero solo lo puede regresar la empresa de cobros
      const es = (p: Pago) => p.id === accion.id && p.metodo !== "enlinea";
      const suelto = pagos.find(es);
      // Si ya habían dado de más, al quitarlo puede quedar justa
      if (suelto) return cerrarSiYa({ ...tablero, pagos: pagos.filter((p) => p !== suelto) }, suelto.mesa, ahora);

      const cerrada = cobradas.find((c) => c.pagos.some(es));
      if (!cerrada || debeAlgo(tablero, cerrada.mesa)) return tablero; // ver YA_HAY_OTRA_CUENTA
      return { ...tablero, cobradas: cobradas.filter((c) => c !== cerrada) }; // las comandas que regresan las manda el servidor
    }

    default: {
      const suya = comandas.find((c) => c.id === accion.id);
      if (!suya) return tablero;
      const cambiada = cambiar(suya, accion, ahora);
      if (cambiada === suya) return tablero;
      const queda = { ...tablero, comandas: comandas.map((c) => (c === suya ? cambiada : c)) };
      // Si le quitaron algo a la cuenta, puede que ya alcance con lo que habían dado
      return cambiada.total < suya.total || cambiada.estado === "cancelado" ? cerrarSiYa(queda, suya.mesa, ahora) : queda;
    }
  }
}

export const sigueAbierta = ({ estado, pagada }: Comanda) => estado !== "cancelado" && !(pagada && estado === "entregado");

const soloLoAbierto = (antes: Tablero, queda: Tablero): Tablero =>
  queda === antes ? antes : { ...queda, comandas: queda.comandas.filter(sigueAbierta) };

// ---------- La cuenta ----------

/** Lo que le falta pagar a una mesa. Es negativo si dieron de más (pagaron una parte y luego les quitaron un platillo). */
const faltaPagar = ({ comandas, pagos }: Tablero, mesa: number) =>
  comandas.reduce((suma, c) => (c.mesa === mesa && porPagar(c) ? suma + c.total : suma), 0) - sumar(pagos.filter((p) => p.mesa === mesa));

const porPagar = ({ estado, pagada }: Comanda) => estado !== "cancelado" && !pagada;

export const debeAlgo = (tablero: Tablero, mesa: number) => faltaPagar(tablero, mesa) !== 0;

/** Con un pago más, venga de donde venga. Nunca se anota de más, ni dos veces el mismo. Completo, como el de arriba. */
export function conPago(tablero: Tablero, pago: Pago): Tablero {
  const { pagos, cobradas } = tablero;
  const falta = faltaPagar(tablero, pago.mesa);
  const yaEsta = [...pagos, ...cobradas.flatMap((c) => c.pagos)].some((p) => p.id === pago.id);
  if (yaEsta || falta <= 0) return tablero; // si falta es 0, otra persona ya la cobró
  return cerrarSiYa({ ...tablero, pagos: [...pagos, { ...pago, monto: Math.min(pago.monto, falta) }] }, pago.mesa, pago.hora);
}

/** Si con lo que han dado se completa, la cuenta se cierra y la mesa queda libre. */
function cerrarSiYa(tablero: Tablero, mesa: number, hora: string): Tablero {
  if (debeAlgo(tablero, mesa)) return tablero;
  const { comandas, llamadas, pagos, cobradas } = tablero;
  const suyos = pagos.filter((p) => p.mesa === mesa);
  return {
    ...tablero,
    comandas: comandas.map((c) => (c.mesa === mesa && porPagar(c) ? { ...c, pagada: true } : c)),
    llamadas: llamadas.filter((l) => !(l.mesa === mesa && l.motivo === "cuenta")),
    pagos: pagos.filter((p) => p.mesa !== mesa),
    cobradas: suyos.length ? [{ mesa, hora, pagos: suyos }, ...cobradas].slice(0, CUANTAS_COBRADAS) : cobradas,
  };
}

const PARA_DESHACER = 15; // minutos

/** ¿La barra todavía puede deshacer esta cuenta? Lo pagado en línea solo lo regresa la empresa de cobros. */
export const sePuedeDeshacer = ({ mesa, hora, pagos }: Cobrada, mesas: Mesa[], ahora: number): boolean =>
  !yaPasoRato(hora, ahora) && pagos.some((p) => p.metodo !== "enlinea") && !mesas.some((m) => m.numero === mesa && m.falta !== 0);

/** Pasado un rato ya se fueron: entonces solo el dueño puede volver a abrir la cuenta, desde su caja. */
export const yaPasoRato = (hora: string, ahora: number) => minutosDesde(hora, ahora) >= PARA_DESHACER;

// Lo que contesta el servidor cuando entiende pero no se puede. La persona lo lee tal cual, así que dice qué hacer.
// Con otra cuenta abierta no se regresa la de antes: quizá es de otra gente, y se les juntaría con la suya.
export const YA_HAY_OTRA_CUENTA = "En esa mesa ya hay otra cuenta abierta. Quita el pago cuando la cobren.";
export const YA_PASO_RATO = `Esa cuenta se cobró hace más de ${PARA_DESHACER} minutos. Ahora solo el dueño la puede regresar, desde su caja.`;
export const diceQueNo = (mensaje: string) => mensaje === YA_HAY_OTRA_CUENTA || mensaje === YA_PASO_RATO;

/** Una comanda después de la acción. Si ya no viene al caso (otra persona se adelantó), regresa la misma. */
export function cambiar(comanda: Comanda, accion: AccionDeComanda, ahora: string): Comanda {
  const { estado, partes } = comanda;
  const con = (partes: Parte[], cambios?: Partial<Comanda>): Comanda => ({ ...comanda, ...cambios, partes, estado: estadoDe(partes) });

  // Lo pagado ya no se corrige ni se cancela: primero se deshace el pago, para que el dinero cuadre
  if (comanda.pagada && (accion.tipo === "corregir" || accion.tipo === "cancelar")) return comanda;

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

/** Una parte de una comanda, con nada más los renglones que le tocan. */
export type Tarea = { parte: Parte; de: Comanda };

/** Lo que va en ese paso, de lo más viejo a lo más nuevo. */
export function partesEn(comandas: Comanda[], estado: Parte["estado"]): Tarea[] {
  const todas = comandas.flatMap((c) =>
    c.partes
      .filter((p) => p.estado === estado)
      .map((parte) => ({ parte, de: { ...c, lineas: c.lineas.filter((l) => estacionesDe(l.name).includes(parte.estacion)) } })),
  );
  return porHora(todas, ({ parte, de }) => parte.lista ?? de.confirmada ?? de.pedida);
}

/** Lo que la cocina, o la barra, tienen enfrente. */
export const porPreparar = ({ comandas }: Tablero, estacion: Estacion): Tarea[] =>
  partesEn(comandas, "preparando").filter(({ parte }) => parte.estacion === estacion);

export type Pendiente =
  | { tipo: "llamada"; de: Llamada }
  | ({ tipo: "lista" } & Tarea) // hay que recogerla
  | { tipo: "nueva"; de: Comanda } // hay que confirmarla
  | ({ tipo: "preparar" } & Tarea); // en la barra

/** Todo lo que tiene que hacer quien atiende las mesas y la barra, que es la misma persona. Primero quien llama y las
 *  cuentas, luego lo que se enfría, lo que se confirma en un segundo y al final lo que tarda. En cada grupo, lo más viejo. */
export function porAtender(tablero: Tablero): Pendiente[] {
  const { comandas, llamadas } = tablero;
  const llaman = porHora(llamadas.filter((l) => !l.vista), (l) => l.desde).map((de) => ({ tipo: "llamada" as const, de }));
  return [
    ...llaman.filter(({ de }) => de.motivo === "mesero"),
    ...llaman.filter(({ de }) => de.motivo !== "mesero"),
    ...partesEn(comandas, "listo").map((lista) => ({ tipo: "lista" as const, ...lista })),
    ...porHora(comandas.filter((c) => c.estado === "nuevo"), (c) => c.pedida).map((de) => ({ tipo: "nueva" as const, de })),
    ...porPreparar(tablero, "barra").map((suya) => ({ tipo: "preparar" as const, ...suya })),
  ];
}

/** Lo que distingue a cada pendiente. Con la primera palabra el timbre sabe cómo sonar (ver timbre). */
export function clave(p: Pendiente): string {
  if (p.tipo === "llamada") return `${p.de.motivo === "mesero" ? "llamada" : "cuenta"}-${p.de.id}`;
  return "parte" in p ? `${p.tipo}-${p.de.id}-${p.parte.estacion}` : `${p.tipo}-${p.de.id}`;
}

/** Lo que suena al llegar, y otra vez cada minuto mientras nadie lo atienda. Lo de la barra no: ya sonó cuando lo
 *  pidieron, y a quien lo está preparando no hay que recordárselo. */
export const paraElTimbre = (pendientes: Pendiente[]): string[] => pendientes.filter((p) => p.tipo !== "preparar").map(clave);

const porHora = <T,>(lista: T[], hora: (de: T) => string): T[] =>
  [...lista].sort((a, b) => hora(a).localeCompare(hora(b)));

export type Mesa = {
  numero: number;
  codigo: string | null;
  comandas: Comanda[];
  total: number; // lo que todavía no se paga
  pagos: Pago[]; // lo que ya han dado, si pagan entre varios
  falta: number;
  cuenta: Llamada | null; // si ya la pidieron
  aviso: string | null;
};

/** Cada mesa con su cuenta. Si una con comandas ya no está dada de alta, también sale: alguien tiene que cobrarla. */
export function resumirMesas(tablero: Tablero): Mesa[] {
  const { mesas, comandas, llamadas, pagos } = tablero;
  const numeros = new Set([...mesas.map((m) => m.numero), ...[...comandas, ...llamadas, ...pagos].map((x) => x.mesa)]);
  return [...numeros]
    .sort((a, b) => a - b)
    .map((numero) => {
      const deAqui = <T extends { mesa: number }>(lista: T[]) => lista.filter((x) => x.mesa === numero);
      const [suyas, llaman, dados] = [deAqui(comandas), deAqui(llamadas), deAqui(pagos)];
      const falta = faltaPagar(tablero, numero);
      return {
        numero,
        codigo: mesas.find((m) => m.numero === numero)?.codigo ?? null,
        comandas: suyas,
        total: falta + sumar(dados),
        pagos: dados,
        falta,
        cuenta: llaman.find((l) => l.motivo === "cuenta") ?? null,
        aviso: avisoDe(suyas, llaman) ?? (falta !== 0 && (llaman.length > 0 || dados.length > 0) ? "por cobrar" : null),
      };
    });
}

// Lo más urgente de la mesa, en pocas palabras
function avisoDe(comandas: Comanda[], llamadas: Llamada[]): string | null {
  const partes = comandas.flatMap((c) => c.partes);
  const llama = (motivo: Llamada["motivo"]) => llamadas.some((l) => l.motivo === motivo && !l.vista);
  if (llama("cuenta")) return "pide la cuenta";
  if (llama("mesero")) return "te llama";
  if (llama("pagada")) return "ya pagó";
  if (donde(partes, "listo")) return `listo en ${donde(partes, "listo")}`;
  if (comandas.some((c) => c.estado === "nuevo")) return "por confirmar";
  if (donde(partes, "preparando")) return `en ${donde(partes, "preparando")}`;
  return null;
}

/** Las cuentas como las ve la barra: las que ya pidieron (o van a medias), en orden de llegada, y aparte las demás.
 *  La que acaban de pedir no está aquí hasta que alguien la vea: mientras, sale en porAtender. */
export function porCobrar(mesas: Mesa[]): { pedidas: Mesa[]; otras: Mesa[] } {
  const deben = mesas.filter((m) => m.falta !== 0 && m.cuenta?.vista !== false);
  const desde = (m: Mesa) => m.cuenta?.desde ?? m.pagos[0]?.hora;
  return { pedidas: porHora(deben.filter(desde), (m) => desde(m)!), otras: deben.filter((m) => !desde(m)) };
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
