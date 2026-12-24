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
import type { schema as codigosSchema } from "../endpoints/admin/codigos_POST.schema";
import type { AdminOrder, AdminReservation, AdminReview, OutputType as DatosDelPanel } from "../endpoints/admin/data_GET.schema";
import type { schema as tableroSchema } from "../endpoints/admin/tablero_POST.schema";
import type { schema as cambioSchema } from "../endpoints/admin/update_POST.schema";
import type { z } from "zod";
import type { Vinculado } from "./aparatos";
import { totalDe, type LineaComanda, type Sucursal } from "./comanda";
import { ESTACIONES, type Estacion } from "./estaciones";
import type { Aparato } from "./puestos";
import { channels } from "./realtimeChannels";
import { aplicar, cambiar, type Accion, type Comanda, type Llamada, type Tablero } from "./tablero";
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
  let c: Comanda = { id, mesa, estado: "nuevo", partes: [], lineas, total: totalDe(lineas), pedida: hace(pedida).toISOString(), confirmada: null };
  if (confirmada !== undefined) c = cambiar(c, { tipo: "confirmar", id, confirmada: true }, hace(confirmada).toISOString());
  for (const estacion of ESTACIONES) {
    const lista = listas[estacion];
    if (lista !== undefined) c = cambiar(c, { tipo: "parte", id, estacion, estado: "listo", de: "preparando" }, hace(lista).toISOString());
    if (entregada) c = cambiar(c, { tipo: "parte", id, estacion, estado: "entregado", de: "listo" }, "");
  }
  return c;
}

export const SABADO: { comandas: Comanda[]; llamadas: Llamada[] } = {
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
  llamadas: [{ id: 1, mesa: 2, motivo: "cuenta", desde: hace(1).toISOString() }],
};

// Lo que va pasando mientras lo pruebas
const PEDIDOS = [
  [pide("aguachile"), pide("tostada", 3), pide("cerveza", 2)],
  [pide("mojarra", 2), pide("horchata")],
  [pide("coctel", 3), pide("empanada", 4, "Una sin queso")],
  [pide("mixto"), pide("pescaditos", 2), pide("horchata", 1, "Con poco hielo")],
];

// ---------- El restaurante ----------

type Opciones = Partial<Pick<Tablero, "comandas" | "llamadas">> & {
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

/** Lo que necesita una pantalla de muestra. */
export const restauranteDeMuestra = (opciones?: Opciones) => crearMundo(opciones).pantalla;

export function crearMundo({ mesas = 7, comandas = [], llamadas = [], abierto = true, confirmaSola = false, apartada, rol = "admin", aparatos = VINCULADOS, vinculado }: Opciones = {}) {
  const tableros: Record<Sucursal, Tablero> = {
    cubitos: { leido: "", mesas: numeradas(mesas), comandas, llamadas },
    plutarco: { leido: "", mesas: numeradas(16), comandas: [], llamadas: [] },
  };
  const fuera = new Map<number, Comanda>(); // lo cobrado y lo cancelado, por si tocan "Deshacer"
  const panel = panelDeMuestra();
  const vinculados: Record<Sucursal, Vinculado[]> = { cubitos: aparatos, plutarco: [] };
  let folio = 201;

  const leer = (sucursal: Sucursal): Tablero => ({ ...tableros[sucursal], leido: new Date().toISOString() });

  function publicar(enVivo: EnVivo, sucursal: Sucursal) {
    const tablero = leer(sucursal);
    enVivo.publish(channels.query(["tablero", sucursal]), { __floot: "query", data: tablero });
    return tablero;
  }

  function hacer(sucursal: Sucursal, accion: Accion) {
    const regresan = accion.tipo === "cobrar" && !accion.cobrada ? accion.ids : accion.tipo === "cancelar" && !accion.cancelada ? [accion.id] : [];
    const antes = { ...tableros[sucursal], comandas: [...tableros[sucursal].comandas, ...regresan.flatMap((id) => fuera.get(id) ?? [])] };
    const despues = aplicar(antes, accion, new Date().toISOString());

    for (const c of antes.comandas) {
      if (!despues.comandas.some(({ id }) => id === c.id)) fuera.set(c.id, accion.tipo === "cancelar" ? { ...c, estado: "cancelado" } : c);
    }
    tableros[sucursal] = despues;
  }

  /** Alguien pide: una mesa libre o, si no queda, otra ronda donde ya comieron. Cada tercera vez, mejor llaman. */
  function pasaAlgo() {
    const { mesas, comandas, llamadas } = tableros.cubitos;
    folio += 1;

    const espera = !confirmaSola && folio % 3 === 0 && comandas.find((c) => c.estado === "entregado" && !llamadas.some((l) => l.mesa === c.mesa));
    if (espera) {
      const llamada: Llamada = { id: folio, mesa: espera.mesa, motivo: folio % 2 ? "cuenta" : "mesero", desde: new Date().toISOString() };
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
        hacer(sucursal, accion);
        return publicar(realtime, sucursal);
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
  return { tableros, fuera, publicar, pantalla };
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
