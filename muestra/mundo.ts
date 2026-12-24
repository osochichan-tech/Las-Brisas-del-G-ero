// La página de afuera hace de servidor: guarda el restaurante inventado y le contesta a las cinco pantallas.
import superjson from "superjson";
import carta from "../carta-supabase.json";
import { armarLineas, leer, leerEnvio, mesaSchema, paraElTelefono, totalDe, type PlatilloCarta } from "../app/helpers/comanda";
import { cuentaDelCliente, llamadaSchema } from "../app/helpers/cuentaDelCliente";
import { crearMundo, SABADO } from "../app/helpers/restauranteDeMuestra";
import { porAtender, porCobrar, porPreparar, resumirMesas, type Comanda } from "../app/helpers/tablero";
import { z } from "zod";

const MESA = 7; // la del teléfono
// Al mesero casi no le queda nada pendiente: así lo que pide el teléfono se ve en cuanto llega
const comandas = SABADO.comandas.filter((c) => c.estado !== "nuevo" && c.partes.every((p) => p.estado !== "listo"));
const { tableros, fuera, publicar, pagarEnLinea, leerBanco, pantalla } = crearMundo({ ...SABADO, comandas, apartada: MESA });

// ---------- La carta, tal como la manda Supabase ----------
const TABLAS = Object.fromEntries(Object.entries(carta).map(([url, texto]) => [url.match(/v1\/(\w+)/)![1], texto as string]));
const categorias = new Map(JSON.parse(TABLAS.categorias).map((c: any) => [c.id, c]));
const platillos: PlatilloCarta[] = JSON.parse(TABLAS.platillos).map((p: any) => ({ ...p, categorias: categorias.get(p.categoria_id) }));

// ---------- Lo que pide el teléfono (lo mismo que endpoints/mesa/*) ----------
const folios = new Map<string, number>(); let numero = 150;
const comandaDe = (id: number) => tableros.cubitos.comandas.find((c) => c.id === id) ?? fuera.get(id)!;
const cuentaDe = (mesa: number) => cuentaDelCliente(tableros.cubitos, mesa, { banco: leerBanco(), enLinea: true });
// Quien está en la página de pago (carta/pago.html). De verdad, esto lo lleva la empresa de cobros
const pagando = new Map<string, { mesa: number; monto: number }>();
const recibo = (c: Comanda) => ({ pedido: c.id, hora: c.pedida, total: c.total, lineas: paraElTelefono(c.lineas) });

function telefono(ruta: string, consulta: URLSearchParams, cuerpo: string): [number, unknown] {
  if (ruta === "estado") return [200, { pedidos: (consulta.get("folios") ?? "").split(",").filter((f) => folios.has(f)).map((folio) => { const c = comandaDe(folios.get(folio)!); return { folio, estado: c.estado, pagada: c.pagada, total: c.total, lineas: paraElTelefono(c.lineas) }; }) }];
  const tablero = tableros.cubitos; const ahora = new Date().toISOString();
  if (ruta === "llamada") {
    const llamada = leer(cuerpo, llamadaSchema); if (!llamada) return [400, { error: "invalido" }];
    const { mesa, motivo, como, con } = llamada; const misma = (l: { mesa: number; motivo: string }) => l.mesa === mesa && l.motivo === motivo;
    tableros.cubitos = { ...tablero, llamadas: [...tablero.llamadas.filter((l) => !misma(l)), { id: ++numero, mesa, motivo, desde: ahora, vista: false, como, con }] };
    publicar(enVivo, "cubitos"); return [200, { ok: true }];
  }
  if (ruta === "cuenta") {
    const quien = mesaSchema.safeParse({ sucursal: consulta.get("sucursal"), mesa: Number(consulta.get("mesa")), codigo: consulta.get("codigo") }).data;
    return quien ? [200, cuentaDe(quien.mesa)] : [400, { error: "invalido" }];
  }
  if (ruta === "pagar") {
    const pedido = leer(cuerpo, mesaSchema.extend({ monto: z.number().int().min(1) })); if (!pedido) return [400, { error: "invalido" }];
    if (cuentaDe(pedido.mesa).falta !== pedido.monto) return [409, { error: "cuenta" }]; // pidieron algo más mientras tanto
    const id = crypto.randomUUID(); pagando.set(id, { mesa: pedido.mesa, monto: pedido.monto });
    return [200, { url: `pago.html?pago=${id}` }];
  }
  if (ruta === "simular-pago") {
    const id = consulta.get("pago") ?? leer(cuerpo, z.object({ pago: z.string() }))?.pago ?? ""; const suyo = pagando.get(id);
    if (!suyo) return [404, { error: "pago" }];
    if (cuerpo) { pagarEnLinea("cubitos", { ...suyo, id, metodo: "enlinea", hora: ahora }); publicar(enVivo, "cubitos"); } // el aviso de "sí pasó"
    return [200, suyo];
  }
  const envio = leerEnvio(cuerpo); if (!envio) return [400, { error: "invalido" }];
  if (folios.has(envio.folio)) return [200, recibo(comandaDe(folios.get(envio.folio)!))];
  const lineas = armarLineas(envio.lineas, platillos); if (!lineas) return [409, { error: "carta" }];
  const nueva: Comanda = { id: ++numero, mesa: envio.mesa, estado: "nuevo", partes: [], lineas, total: totalDe(lineas), pedida: ahora, confirmada: null, pagada: false };
  tableros.cubitos = { ...tablero, comandas: [...tablero.comandas, nueva] }; folios.set(envio.folio, nueva.id);
  publicar(enVivo, "cubitos"); return [200, recibo(nueva)];
}

// ---------- El cable entre las pantallas ----------
const marcos = Object.fromEntries([...document.querySelectorAll("iframe")].map((m) => [m.id, m])) as Record<"cliente" | "mesero" | "cocina" | "barra" | "dueno", HTMLIFrameElement>;
const enVivo = { publish: (canal: string, datos: unknown) => { for (const m of Object.values(marcos)) m.contentWindow!.postMessage({ canal, datos: superjson.stringify({ canal, datos }) }, "*"); despues(); } };

async function contestar({ ruta, metodo, cuerpo }: { ruta: string; metodo: string; cuerpo: string }): Promise<[number, string]> {
  const url = new URL(ruta, "https://muestra"); const partes = url.pathname.split("/").filter(Boolean);
  if (partes[0] === "rest") return [200, TABLAS[partes[2]] ?? "[]"];
  const nombre = partes.slice(1).join("/");
  if (nombre.startsWith("mesa/")) { const [estado, datos] = telefono(partes[2], url.searchParams, cuerpo); return [estado, JSON.stringify(datos)]; }
  if (nombre === "asistente") return [200, JSON.stringify({ respuesta: "En esta muestra no contesto. En la página de verdad sí: pregúntame por la carta, los horarios o las sucursales." })];
  const respuesta = (pantalla.backend as Record<string, any>)[`${nombre}_${metodo}`]; if (respuesta === undefined) return [404, superjson.stringify({ error: "No está en la muestra" })];
  const datos = typeof respuesta === "function" ? await respuesta({ url: ruta, method: metodo, body: cuerpo }, { realtime: enVivo }) : respuesta;
  return [200, superjson.stringify(datos)];
}
addEventListener("message", async ({ source, data }) => {
  const marco = Object.values(marcos).find((m) => m.contentWindow === source); if (!marco) return;
  if (data.nota) return decir(data.nota);
  if (data.id) { const [estado, cuerpo] = await contestar(data); await new Promise((r) => setTimeout(r, 120)); marco.contentWindow!.postMessage({ para: data.id, estado, cuerpo }, "*"); }
});

// ---------- La página de afuera ----------
const nota = document.querySelector<HTMLElement>("[role=status]")!; const NOTA = nota.textContent!; let reloj = 0;
function decir(texto: string) { nota.textContent = texto; clearTimeout(reloj); reloj = window.setTimeout(() => (nota.textContent = NOTA), 6000); }

const botones = [...document.querySelectorAll<HTMLButtonElement>("nav button")];
function ver(cual: string) { document.body.dataset.ver = cual; for (const b of botones) { b.setAttribute("aria-pressed", String(b.value === cual)); if (b.value === cual) delete b.dataset.nuevo; } }
for (const b of botones) b.addEventListener("click", () => ver(b.value));
const ancha = matchMedia("(min-width: 68rem)"); const acomodar = () => ver(ancha.matches ? "mesero" : "cliente"); ancha.addEventListener("change", acomodar); acomodar();

// Un punto en la pestaña que no estás viendo cuando ahí hay algo nuevo
const loDe = { mesero: () => porAtender(tableros.cubitos).map((p) => `${p.tipo} ${p.de.id} ${p.tipo === "lista" ? p.parte.estacion : ""}`), cocina: () => porPreparar(tableros.cubitos, "cocina").map((c) => String(c.id)), barra: () => [...porPreparar(tableros.cubitos, "barra").map((c) => String(c.id)), ...porCobrar(resumirMesas(tableros.cubitos)).pedidas.map((m) => `cuenta ${m.numero} ${m.cuenta?.id}`)], dueno: () => pantalla.backend["admin/caja_GET"]().pagos.map((p) => p.id) };
const visto: Record<string, string[]> = {};
function despues() {
  for (const [cual, leer] of Object.entries(loDe)) {
    const ahora = leer(); if (document.body.dataset.ver !== cual && ahora.some((x) => !visto[cual]?.includes(x))) botones.find((b) => b.value === cual)!.dataset.nuevo = "";
    visto[cual] = ahora;
  }
  marcos.cliente.contentWindow!.postMessage({ mira: true }, "*"); // que el sello de la comanda cambie al momento
}
despues(); for (const b of botones) delete b.dataset.nuevo;
marcos.cliente.src = `carta/carta.html?sucursal=cubitos&mesa=${MESA}&codigo=muestra`; marcos.mesero.src = "pantallas.html?ver=mesas"; marcos.cocina.src = "pantallas.html?ver=cocina"; marcos.barra.src = "pantallas.html?ver=barra"; marcos.dueno.src = `pantallas.html?ver=${encodeURIComponent("admin?ver=caja")}`;
