// =============================================================================
// restauranteDeMuestra — Un restaurante inventado que vive en la memoria del
// navegador, para probar las pantallas sin iniciar sesión ni tocar la base de
// datos (ver pages/*.__example).
//
// Lo inventado son los clientes. Lo que pasa al tocar cada botón sale de la
// misma función que usa el servidor: `aplicar`, en tablero.
// =============================================================================
import superjson from "superjson";
import type { schema as aparatosSchema } from "../endpoints/admin/aparatos_POST.schema";
import type { OutputType as Caja, PagoDeHoy } from "../endpoints/admin/caja_GET.schema";
import type { schema as bancoNuevoSchema } from "../endpoints/admin/caja_POST.schema";
import type { schema as codigosSchema } from "../endpoints/admin/codigos_POST.schema";
import type { AdminOrder, AdminReservation, AdminReview, OutputType as DatosDelPanel } from "../endpoints/admin/data_GET.schema";
import type { schema as tableroSchema } from "../endpoints/admin/tablero_POST.schema";
import type { schema as cambioSchema } from "../endpoints/admin/update_POST.schema";
import type { z } from "zod";
import type { Vinculado } from "./aparatos";
import { billetes, DE_MANO, type Banco, type Metodo, type Pago } from "./cobro";
import { SUCURSALES, totalDe, type LineaComanda, type Sucursal } from "./comanda";
import { ESTACIONES, type Estacion } from "./estaciones";
import type { Aparato } from "./puestos";
import { channels } from "./realtimeChannels";
import { aplicar, cambiar, conPago, debeAlgo, resumirMesas, YA_HAY_OTRA_CUENTA, type Accion, type Cobrada, type Comanda, type Llamada, type Tablero } from "./tablero";
import type { User } from "./User";

type EnVivo = { publish: (canal: string, datos: unknown) => void };
/** Lo que Floot le pasa a cada respuesta de muestra. No es un Request: la dirección viene sin dominio y el cuerpo ya es texto. */
type Peticion = { url: string; method: string; body?: string };
type Contexto = { realtime: EnVivo };

const parametro = ({ url }: Peticion, nombre: string) => new URLSearchParams(url.split("?")[1]).get(nombre);
const cuerpo = <T extends z.ZodType>({ body }: Peticion) => superjson.parse<z.infer<T>>(body ?? "");

const hace = (minutos: number) => new Date(Date.now() - minutos * 60_000);

// ---------- Lo que se puede pedir (nombres y precios de la carta) ----------

const CARTA = {
  empanada: { itemId: 1, name: "Entradas · Empanada de camarón", size: null, price: 48 },
  tostada: { itemId: 8, name: "Entradas · Tostada de camarón con pulpo", size: null, price: 70 },
  torre: { itemId: 13, name: "Entradas · Torre de mariscos", size: null, price: 260 },
  aguachile: { itemId: 18, name: "Aguachiles rojo y verde · Camarón rojo", size: null, price: 215 },
  coctel: { itemId: 32, name: "Cócteles · A las brisas", size: "Grande", price: 185 },
  mixto: { itemId: 40, name: "Camarones · Mixto de camarón", size: null, price: 290 },
  mojarra: { itemId: 52, name: "Mojarras · Al mojo de ajo", size: null, price: 210 },
  cazuela: { itemId: 97, name: "Caldos · Cazuela de mariscos", size: null, price: 185 },
  pescaditos: { itemId: 116, name: "Menú infantil · Pescaditos fritos", size: null, price: 115 },
  horchata: { itemId: 132, name: "Aguas · Horchata", size: "Jarra", price: 105 },
  cerveza: { itemId: 142, name: "Cerveza · Cerveza", size: null, price: 48 },
};

const pide = (platillo: keyof typeof CARTA, qty = 1, note = ""): LineaComanda => ({ ...CARTA[platillo], qty, note });

/** Hace cuántos minutos pasó cada cosa. Lo que no se dice, todavía no pasa. */
type Horas = { pedida: number; confirmada?: number; entregada?: boolean } & Partial<Record<Estacion, number>>; // cocina, barra: cuándo terminó

/** Una comanda que pasa por los mismos botones que las de verdad. */
export function comanda(id: number, mesa: number, { pedida, confirmada, entregada, ...listas }: Horas, ...lineas: LineaComanda[]): Comanda {
  let c: Comanda = { id, mesa, estado: "nuevo", partes: [], lineas, total: totalDe(lineas), pedida: hace(pedida).toISOString(), confirmada: null, pagada: false };
  if (confirmada !== undefined) c = cambiar(c, { tipo: "confirmar", id, confirmada: true }, hace(confirmada).toISOString());
  for (const estacion of ESTACIONES) {
    const lista = listas[estacion];
    if (lista !== undefined) c = cambiar(c, { tipo: "parte", id, estacion, estado: "listo", de: "preparando" }, hace(lista).toISOString());
    if (entregada) c = cambiar(c, { tipo: "parte", id, estacion, estado: "entregado", de: "listo" }, "");
  }
  return c;
}

/** Una mesa que ya comió, ya pagó y ya se fue. */
type YaPago = { mesa: number; hace: number; metodo: Metodo; lineas: LineaComanda[] };
const pago = (mesa: number, hace: number, metodo: Metodo, ...lineas: LineaComanda[]): YaPago => ({ mesa, hace, metodo, lineas });

export const SABADO: { comandas: Comanda[]; llamadas: Llamada[]; yaPagaron: Record<Sucursal, YaPago[]> } = {
  comandas: [
    comanda(101, 1, { pedida: 62, confirmada: 60, barra: 56, entregada: true }, pide("torre"), pide("cerveza", 4)),
    comanda(102, 2, { pedida: 48, confirmada: 46, cocina: 30, barra: 43, entregada: true }, pide("cazuela"), pide("mojarra"), pide("horchata")),
    comanda(103, 3, { pedida: 31, confirmada: 29 }, pide("mixto"), pide("mojarra", 2, "Una sin arroz"), pide("pescaditos")),
    comanda(104, 7, { pedida: 24, confirmada: 22, cocina: 2 }, pide("empanada", 3), pide("tostada", 2)),
    comanda(105, 5, { pedida: 20, confirmada: 18 }, pide("aguachile", 1, "Bien picoso"), pide("tostada", 2)),
    comanda(106, 5, { pedida: 7, confirmada: 6 }, pide("torre")),
    comanda(107, 1, { pedida: 6, confirmada: 5, barra: 1 }, pide("coctel", 2), pide("horchata"), pide("mojarra")),
    comanda(108, 3, { pedida: 4, confirmada: 3 }, pide("coctel", 1, "Sin cebolla"), pide("cerveza", 2)),
    comanda(109, 4, { pedida: 2 }, pide("coctel", 2), pide("torre", 1, "Con la salsa aparte"), pide("mixto")),
  ],
  llamadas: [{ id: 1, mesa: 2, motivo: "cuenta", desde: hace(1).toISOString(), vista: false, como: "efectivo", con: 700 }],
  yaPagaron: {
    cubitos: [
      pago(6, 11, "terminal", pide("mixto", 2), pide("horchata")),
      pago(4, 26, "efectivo", pide("coctel", 2), pide("cerveza", 3)),
      pago(7, 41, "transferencia", pide("cazuela", 2), pide("tostada", 2)),
      pago(5, 58, "efectivo", pide("aguachile"), pide("empanada", 3)),
      pago(3, 75, "terminal", pide("torre", 2), pide("cerveza", 6)),
      pago(1, 96, "efectivo", pide("pescaditos", 2), pide("mojarra")),
      pago(2, 130, "efectivo", pide("empanada", 4), pide("cerveza", 2)),
    ],
    plutarco: [
      pago(12, 4, "efectivo", pide("mixto"), pide("horchata")),
      pago(3, 19, "terminal", pide("torre"), pide("aguachile", 2), pide("cerveza", 4)),
      pago(8, 33, "terminal", pide("cazuela", 3), pide("horchata")),
      pago(15, 52, "efectivo", pide("tostada", 4), pide("cerveza", 4)),
      pago(1, 70, "transferencia", pide("mojarra", 3), pide("coctel")),
      pago(6, 88, "efectivo", pide("empanada", 6), pide("pescaditos")),
      pago(10, 104, "terminal", pide("mixto", 2), pide("torre")),
      pago(4, 142, "efectivo", pide("coctel", 2)),
    ],
  },
};

// Lo que va pasando mientras lo pruebas
const PEDIDOS = [
  [pide("aguachile"), pide("tostada", 3), pide("cerveza", 2)],
  [pide("mojarra", 2), pide("horchata")],
  [pide("coctel", 3), pide("empanada", 4, "Una sin queso")],
  [pide("mixto"), pide("pescaditos", 2), pide("horchata", 1, "Con poco hielo")],
];

// ---------- El restaurante ----------

type Opciones = Partial<typeof SABADO> & {
  mesas?: number;
  abierto?: boolean; // si llega más gente mientras lo pruebas
  confirmaSola?: boolean; // para probar la cocina y la barra sin que nadie haga de mesero
  apartada?: number; // una mesa donde no se sienta nadie más
  rol?: User["role"];
  aparatos?: Vinculado[];
  vinculado?: Aparato; // la pantalla como la ve ese aparato, sin la cuenta del dueño
};

export const VINCULADOS: Vinculado[] = [
  { id: 1, nombre: "Teléfono de Juan", puesto: "mesero", visto: hace(2).toISOString() },
  { id: 2, nombre: "Tableta de la cocina", puesto: "cocina", visto: hace(190).toISOString() },
  { id: 3, nombre: "Tableta de la barra", puesto: "barra", visto: hace(26 * 60).toISOString() },
];

const BANCO: Banco = { banco: "Banco de ejemplo", clabe: "0".repeat(18), titular: "Quien reciba el dinero" };

/** Una cuenta cerrada, con lo que hace falta para volver a abrirla. */
type Cerrada = Cobrada & { sucursal: Sucursal; comandas: number[]; llamadas: Llamada[] };

/** Lo que necesita una pantalla de muestra. */
export const restauranteDeMuestra = (opciones?: Opciones) => crearMundo(opciones).pantalla;

export function crearMundo(opciones: Opciones = {}) {
  const { mesas = 7, comandas = [], llamadas = [], yaPagaron, abierto = true, confirmaSola = false, apartada, rol = "admin", aparatos = VINCULADOS, vinculado } = opciones;
  const vacio = (cuantas: number): Tablero => ({ leido: "", mesas: numeradas(cuantas), comandas: [], llamadas: [], pagos: [], cobradas: [] });
  const tableros: Record<Sucursal, Tablero> = { cubitos: { ...vacio(mesas), comandas, llamadas }, plutarco: vacio(16) };

  // Lo que ya no está en ningún tablero. En la base de datos nada se borra, y por eso se puede deshacer
  const fuera = new Map<number, Comanda>();
  const cerradas: Cerrada[] = []; // las de cada sucursal, la más reciente primero
  const quitados: PagoDeHoy[] = [];
  let banco: Banco | null = BANCO;

  const panel = panelDeMuestra();
  const vinculados: Record<Sucursal, Vinculado[]> = { cubitos: aparatos, plutarco: [] };
  let folio = 201;

  const leer = (sucursal: Sucursal): Tablero => ({ ...tableros[sucursal], leido: new Date().toISOString() });

  function publicar(enVivo: EnVivo, sucursal: Sucursal) {
    const tablero = leer(sucursal);
    enVivo.publish(channels.query(["tablero", sucursal]), { __floot: "query", data: tablero });
    enVivo.publish(channels.query(["admin-caja"]), { __floot: "invalidate" });
    return tablero;
  }

  function hacer(sucursal: Sucursal, accion: Accion) {
    const ahora = new Date().toISOString();
    const antes = conLoGuardado(sucursal, accion);
    if (accion.tipo === "quitarPago") quitados.push(...antes.pagos.filter((p) => p.id === accion.id && p.metodo !== "enlinea").map((p) => ({ ...p, sucursal, quitado: true })));
    poner(sucursal, antes, aplicar(antes, accion, ahora), (c) => {
      switch (accion.tipo) {
        case "confirmar": case "parte": case "corregir": case "cancelar":
          return c.id === accion.id ? cambiar(c, accion, ahora) : c;
        default:
          return c;
      }
    });
  }

  /** Lo que paga un cliente desde su teléfono: no lo anota nadie, y al mesero solo se le avisa. */
  function pagarEnLinea(sucursal: Sucursal, pago: Pago) {
    const antes = tableros[sucursal];
    const despues = conPago(antes, pago);
    if (despues === antes) return;
    const aviso: Llamada = { id: ++folio, mesa: pago.mesa, motivo: "pagada", desde: pago.hora, vista: false, como: "enlinea", con: pago.monto };
    poner(sucursal, antes, { ...despues, llamadas: [...despues.llamadas, aviso] });
  }

  /** La cuenta que se volvería a abrir si se quita ese pago. */
  const cerradaCon = (accion: Accion) =>
    accion.tipo === "quitarPago" ? cerradas.find((c) => c.pagos.some((p) => p.id === accion.id && p.metodo !== "enlinea")) : undefined;

  /** Para deshacer hay que volver a sacar lo guardado: una comanda cancelada, o una cuenta ya cerrada. */
  function conLoGuardado(sucursal: Sucursal, accion: Accion): Tablero {
    const tablero = tableros[sucursal];
    if (accion.tipo === "cancelar" && !accion.cancelada) {
      const suya = fuera.get(accion.id);
      return suya ? { ...tablero, comandas: [...tablero.comandas, suya] } : tablero;
    }
    const cerrada = cerradaCon(accion);
    if (!cerrada) return tablero;

    cerradas.splice(cerradas.indexOf(cerrada), 1);
    const suyas = cerrada.comandas.map((id) => tablero.comandas.find((c) => c.id === id) ?? fuera.get(id)!);
    return {
      ...tablero,
      comandas: [...tablero.comandas.filter((c) => !suyas.includes(c)), ...suyas.map((c) => ({ ...c, pagada: false }))],
      llamadas: [...tablero.llamadas, ...cerrada.llamadas],
      pagos: [...tablero.pagos, ...cerrada.pagos],
    };
  }

  /** Cambia el tablero y guarda lo que salió de él. */
  function poner(sucursal: Sucursal, antes: Tablero, despues: Tablero, comoQuedo = (c: Comanda) => c) {
    for (const c of antes.comandas) {
      if (despues.comandas.some(({ id }) => id === c.id)) continue;
      const quedo = comoQuedo(c);
      fuera.set(c.id, { ...quedo, pagada: quedo.estado !== "cancelado" });
    }
    const [nueva] = despues.cobradas;
    if (nueva && !cerradas.some((c) => c.pagos[0].id === nueva.pagos[0].id)) {
      const suyo = (x: { mesa: number }) => x.mesa === nueva.mesa;
      cerradas.unshift({
        ...nueva,
        sucursal,
        comandas: antes.comandas.filter((c) => suyo(c) && !c.pagada).map((c) => c.id),
        llamadas: antes.llamadas.filter((l) => suyo(l) && l.motivo === "cuenta"),
      });
    }
    tableros[sucursal] = {
      ...despues,
      llamadas: despues.llamadas.map((l) => (l.id < 0 ? { ...l, id: ++folio } : l)), // la que mandó el mesero trae un número prestado
      cobradas: ultimas(sucursal),
    };
  }

  const ultimas = (sucursal: Sucursal): Cobrada[] =>
    cerradas.filter((c) => c.sucursal === sucursal).slice(0, 5).map(({ mesa, hora, pagos }) => ({ mesa, hora, pagos }));

  /** Todo lo que entró hoy, como lo ve el dueño. */
  const caja = (): Caja => {
    const sucursales = Object.keys(SUCURSALES) as Sucursal[];
    const pagos = [
      ...sucursales.flatMap((sucursal) => tableros[sucursal].pagos.map((p) => ({ ...p, sucursal, quitado: false }))),
      ...cerradas.flatMap(({ sucursal, pagos }) => pagos.map((p) => ({ ...p, sucursal, quitado: false }))),
      ...quitados,
    ];
    return { pagos: pagos.sort((a, b) => b.hora.localeCompare(a.hora)), banco };
  };

  // Los que ya se fueron: cada quien pidió, le llevaron todo y pagó
  for (const [sucursal, cuentas] of Object.entries(yaPagaron ?? {}) as [Sucursal, YaPago[]][]) {
    for (const { mesa, hace: minutos, metodo, lineas } of [...cuentas].reverse()) {
      const id = 60 + cerradas.length;
      const suya = comanda(id, mesa, { pedida: minutos + 50, confirmada: minutos + 48, cocina: minutos + 30, barra: minutos + 40, entregada: true }, ...lineas);
      const hora = hace(minutos).toISOString();
      fuera.set(id, { ...suya, pagada: true });
      cerradas.unshift({ sucursal, mesa, hora, pagos: [{ id: `pago-${id}`, mesa, metodo, monto: suya.total, hora }], comandas: [id], llamadas: [] });
    }
    tableros[sucursal].cobradas = ultimas(sucursal);
  }

  /** Alguien pide: una mesa libre o, si no queda, otra ronda donde ya comieron. Cada tercera vez, mejor llaman. */
  function pasaAlgo() {
    const { mesas, comandas, llamadas } = tableros.cubitos;
    folio += 1;

    const espera = !confirmaSola && folio % 3 === 0 && comandas.find((c) => c.estado === "entregado" && !llamadas.some((l) => l.mesa === c.mesa));
    if (espera) {
      const motivo = folio % 2 ? "cuenta" : "mesero";
      const como = motivo === "cuenta" ? DE_MANO[Math.floor(folio / 3) % DE_MANO.length] : null;
      const falta = resumirMesas(tableros.cubitos).find((m) => m.numero === espera.mesa)?.falta ?? 0;
      const llamada: Llamada = { id: folio, mesa: espera.mesa, motivo, desde: new Date().toISOString(), vista: false, como, con: como === "efectivo" ? billetes(falta)[0] : null };
      tableros.cubitos = { ...tableros.cubitos, llamadas: [...llamadas, llamada] };
      return;
    }
    const otras = mesas.filter((m) => m.numero !== apartada && !llamadas.some((l) => l.mesa === m.numero));
    const esperando = (c: Comanda) => c.estado !== "entregado";
    const libre = otras.find((m) => !comandas.some((c) => c.mesa === m.numero)) ?? otras.find((m) => !comandas.some((c) => c.mesa === m.numero && esperando(c)));
    if (!libre) return; // todas están esperando algo
    const nueva = comanda(folio, libre.numero, { pedida: 0, confirmada: confirmaSola ? 0 : undefined }, ...PEDIDOS[folio % PEDIDOS.length]);
    tableros.cubitos = { ...tableros.cubitos, comandas: [...comandas, nueva] };
  }

  const pantalla = {
    storage: { "brisas-sucursal": "cubitos" },
    backend: {
      "auth/session_GET": vinculado
        ? { error: "Not authenticated" }
        : { user: { id: 1, email: "muestra@ejemplo.com", displayName: "Muestra", avatarUrl: null, role: rol } satisfies User },
      "aparato/sesion_GET": { aparato: vinculado ?? null },
      "auth/logout_POST": { success: true, message: "" },
      "admin/tablero_GET": (peticion: Peticion) => leer(parametro(peticion, "sucursal") as Sucursal),
      "admin/tablero_POST": (peticion: Peticion, { realtime }: Contexto) => {
        const { sucursal, accion } = cuerpo<typeof tableroSchema>(peticion);
        const cerrada = cerradaCon(accion);
        if (cerrada && debeAlgo(tableros[sucursal], cerrada.mesa)) return { error: YA_HAY_OTRA_CUENTA };
        hacer(sucursal, accion);
        return publicar(realtime, sucursal);
      },
      "admin/caja_GET": caja,
      "admin/caja_POST": (peticion: Peticion, { realtime }: Contexto) => {
        ({ banco } = cuerpo<typeof bancoNuevoSchema>(peticion));
        realtime.publish(channels.query(["admin-caja"]), { __floot: "invalidate" });
        return { ok: true };
      },
      "admin/codigos_POST": (peticion: Peticion, { realtime }: Contexto) => {
        const pedido = cuerpo<typeof codigosSchema>(peticion);
        const { mesas } = tableros[pedido.sucursal];
        const quedan =
          "cuantas" in pedido
            ? numeradas(pedido.cuantas).map((m) => mesas.find((ya) => ya.numero === m.numero) ?? m)
            : mesas.map((m) => (m.numero === pedido.numero ? { ...m, codigo: codigo() } : m));
        tableros[pedido.sucursal] = { ...tableros[pedido.sucursal], mesas: quedan };
        return publicar(realtime, pedido.sucursal);
      },
      "admin/aparatos_GET": (peticion: Peticion) => vinculados[parametro(peticion, "sucursal") as Sucursal],
      "admin/aparatos_POST": (peticion: Peticion, { realtime }: Contexto) => {
        const pedido = cuerpo<typeof aparatosSchema>(peticion);
        const { sucursal } = pedido;
        const quedan = (lista: Vinculado[]) => {
          vinculados[sucursal] = lista;
          realtime.publish(channels.query(["aparatos", sucursal]), { __floot: "query", data: lista });
        };
        if ("quitar" in pedido) {
          quedan(vinculados[sucursal].filter((a) => a.id !== pedido.quitar));
          return { pase: null };
        }
        const { nombre, puesto } = pedido;
        folio += 1;
        const nuevo: Vinculado = { id: folio, nombre, puesto, visto: new Date().toISOString() };
        setTimeout(() => quedan([...vinculados[sucursal], nuevo]), 9_000); // como si alguien lo hubiera escaneado
        return { pase: { id: folio, codigo: codigo() + codigo().slice(0, 2), minutos: 10 } };
      },
      "admin/data_GET": (peticion: Peticion) => panel.leer(parametro(peticion, "kind") as DatosDelPanel["kind"]),
      "admin/menu_GET": () => ({ categories: panel.carta }),
      "admin/update_POST": (peticion: Peticion) => {
        panel.guardar(cuerpo<typeof cambioSchema>(peticion));
        return { ok: true };
      },
    },
    realtime: {
      userId: "1",
      script: (enVivo: EnVivo) => {
        if (!abierto) return;
        const siguiente = () => {
          pasaAlgo();
          publicar(enVivo, "cubitos");
        };
        const primero = setTimeout(siguiente, 6_000);
        const reloj = setInterval(siguiente, 20_000);
        return () => {
          clearTimeout(primero);
          clearInterval(reloj);
        };
      },
    },
  };
  return { tableros, fuera, publicar, pagarEnLinea, leerBanco: () => banco, pantalla };
}

const codigo = () => Math.random().toString(36).slice(2, 8).padEnd(6, "x");
const numeradas = (cuantas: number) => Array.from({ length: cuantas }, (_, i) => ({ numero: i + 1, codigo: codigo() }));

// ---------- El panel del dueño ----------

function panelDeMuestra() {
  const orders: AdminOrder[] = [
    { id: 98, customerName: "Mariana", phone: "0000000000", branch: "cubitos", mode: "recoger", notes: "Paso a las 4 y media", items: [pide("empanada", 4), pide("coctel")], total: 377, status: "nuevo", createdAt: hace(3) },
    { id: 97, customerName: "Don Chuy", phone: "0000000000", branch: "plutarco", mode: "comer", notes: "", items: [pide("mixto", 2)], total: 580, status: "preparando", createdAt: hace(26) },
  ];
  const reservations: AdminReservation[] = [
    { id: 1, name: "Lupita", phone: "0000000000", branch: "plutarco", reservedFor: hace(-26 * 60), people: 8, notes: "Es cumpleaños, llevamos pastel", status: "pendiente", createdAt: hace(90) },
    { id: 2, name: "Óscar", phone: "0000000000", branch: "cubitos", reservedFor: hace(-50 * 60), people: 4, notes: "", status: "confirmada", createdAt: hace(300) },
  ];
  const reviews: AdminReview[] = [
    { id: 1, name: "Andrea", rating: 5, text: "Todo muy rico y nos atendieron rápido.", favoriteDish: "Torre de mariscos", status: "pendiente", aiNote: "Se ve real y no trae groserías.", createdAt: hace(200) },
    { id: 2, name: "Beto", rating: 4, text: "Muy sabroso, aunque tardaron con la cuenta.", favoriteDish: "", status: "publicada", aiNote: "Opinión normal.", createdAt: hace(4000) },
  ];
  const items = Object.values(CARTA).map((p) => ({ id: p.itemId, name: p.name.split(" · ")[1], prices: [p.price], isAvailable: true, isFeatured: p === CARTA.torre }));

  const VENTAS = [4200, 5100, 3900, 7400, 12800, 14600, 9800, 4600, 4900, 5600, 8100, 13900, 15200, 6300];
  const stats = {
    days: VENTAS.map((ventas, i) => ({ day: hace((13 - i) * 24 * 60).toLocaleDateString("es-MX", { day: "numeric", month: "short" }), pedidos: Math.round(ventas / 420), ventas })),
    topDishes: items.slice(0, 6).map(({ name }, i) => ({ name, qty: [64, 51, 38, 33, 21, 12][i] })),
    totals: { pedidos: 278, ventas: VENTAS.reduce((a, b) => a + b), reservaciones: 2, resenasPendientes: 1 },
  };

  return {
    carta: [{ id: 1, name: "Algunos platillos", sizeLabels: [], items }],
    leer: (kind: DatosDelPanel["kind"]): DatosDelPanel => {
      switch (kind) {
        case "orders": return { kind, orders };
        case "reservations": return { kind, reservations };
        case "reviews": return { kind, reviews };
        case "stats": return { kind, stats };
      }
    },
    guardar: ({ kind, id, ...cambio }: z.infer<typeof cambioSchema>) => {
      const lista: { id: number }[] = { order: orders, reservation: reservations, review: reviews, menuItem: items }[kind];
      Object.assign(lista.find((x) => x.id === id) ?? {}, cambio);
    },
  };
}
