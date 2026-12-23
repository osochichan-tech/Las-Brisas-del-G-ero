// La página de afuera hace de servidor: guarda el restaurante inventado y le contesta a las tres pantallas.
import superjson from "superjson";
import carta from "../carta-supabase.json";
import { armarLineas, leer, leerEnvio, mesaSchema, paraElTelefono, totalDe, type PlatilloCarta } from "../app/helpers/comanda";
import { crearMundo, SABADO } from "../app/helpers/restauranteDeMuestra";
import type { Comanda } from "../app/helpers/tablero";
import { z } from "zod";

const MESA = 12; // la del teléfono; las demás ya tienen gente
// Al mesero casi no le queda nada pendiente: así lo que pide el teléfono se ve en cuanto llega
const comandas = SABADO.comandas.filter((c) => c.estado === "entregado" || c.estado === "preparando");
const { tableros, fuera, publicar, pantalla } = crearMundo({ ...SABADO, comandas, mesas: 12 });

// ---------- La carta, tal como la manda Supabase ----------
const TABLAS = Object.fromEntries(Object.entries(carta).map(([url, texto]) => [url.match(/v1\/(\w+)/)![1], texto as string]));
const categorias = new Map(JSON.parse(TABLAS.categorias).map((c: any) => [c.id, c]));
const platillos: PlatilloCarta[] = JSON.parse(TABLAS.platillos).map((p: any) => ({ ...p, categorias: categorias.get(p.categoria_id) }));

// ---------- Lo que pide el teléfono (lo mismo que endpoints/mesa/*) ----------
const folios = new Map<string, number>(); let numero = 150;
const comandaDe = (id: number) => tableros.cubitos.comandas.find((c) => c.id === id) ?? fuera.get(id)!;
const estadoDe = (c: Comanda) => (tableros.cubitos.comandas.includes(c) || c.estado === "cancelado" ? c.estado : "entregado");
const recibo = (c: Comanda) => ({ pedido: c.id, hora: c.pedida, total: c.total, lineas: paraElTelefono(c.lineas) });

function telefono(ruta: string, consulta: URLSearchParams, cuerpo: string): [number, unknown] {
  if (ruta === "estado") return [200, { pedidos: (consulta.get("folios") ?? "").split(",").filter((f) => folios.has(f)).map((folio) => { const c = comandaDe(folios.get(folio)!); return { folio, estado: estadoDe(c), total: c.total, lineas: paraElTelefono(c.lineas) }; }) }];
  const tablero = tableros.cubitos; const ahora = new Date().toISOString();
  if (ruta === "llamada") {
    const llamada = leer(cuerpo, mesaSchema.extend({ motivo: z.enum(["mesero", "cuenta"]) })); if (!llamada) return [400, { error: "invalido" }];
    tableros.cubitos = { ...tablero, llamadas: [...tablero.llamadas.filter((l) => l.mesa !== llamada.mesa), { id: ++numero, mesa: llamada.mesa, motivo: llamada.motivo, desde: ahora }] };
    publicar(enVivo, "cubitos"); return [200, { ok: true }];
  }
  const envio = leerEnvio(cuerpo); if (!envio) return [400, { error: "invalido" }];
  if (folios.has(envio.folio)) return [200, recibo(comandaDe(folios.get(envio.folio)!))];
  const lineas = armarLineas(envio.lineas, platillos); if (!lineas) return [409, { error: "carta" }];
  const nueva: Comanda = { id: ++numero, mesa: envio.mesa, estado: "nuevo", lineas, total: totalDe(lineas), pedida: ahora, confirmada: null, lista: null };
  tableros.cubitos = { ...tablero, comandas: [...tablero.comandas, nueva] }; folios.set(envio.folio, nueva.id);
  publicar(enVivo, "cubitos"); return [200, recibo(nueva)];
}

// ---------- El cable entre las pantallas ----------
const marcos = Object.fromEntries([...document.querySelectorAll("iframe")].map((m) => [m.id, m])) as Record<"cliente" | "mesero" | "cocina", HTMLIFrameElement>;
const enVivo = { publish: (canal: string, datos: unknown) => { for (const m of Object.values(marcos)) m.contentWindow!.postMessage({ canal, datos: superjson.stringify({ canal, datos }) }, "*"); despues(); } };

async function contestar({ ruta, metodo, cuerpo }: { ruta: string; metodo: string; cuerpo: string }): Promise<[number, string]> {
  const url = new URL(ruta, "https://muestra"); const partes = url.pathname.split("/").filter(Boolean);
  if (partes[0] === "rest") return [200, TABLAS[partes[2]] ?? "[]"];
  const nombre = partes.slice(1).join("/");
  if (nombre.startsWith("mesa/")) { const [estado, datos] = telefono(partes[2], url.searchParams, cuerpo); return [estado, JSON.stringify(datos)]; }
  if (nombre === "asistente") return [200, JSON.stringify({ respuesta: "En esta muestra no contesto. En la página de verdad sí: pregúntame por la carta, los horarios o las sucursales." })];
  const respuesta = (pantalla.backend as Record<string, any>)[`${nombre}_${metodo}`]; if (respuesta === undefined) return [404, superjson.stringify({ error: "No está en la muestra" })];
  const datos = typeof respuesta === "function" ? await respuesta(new Request(url, { method: metodo, body: metodo === "GET" ? undefined : cuerpo }), enVivo) : respuesta;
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
let antes = ""; let cocinaAntes = "";
function despues() {
  const { comandas, llamadas } = tableros.cubitos; const de = (e: string) => comandas.filter((c) => c.estado === e).map((c) => c.id).join();
  const ahora = [de("nuevo"), de("listo"), llamadas.map((l) => l.id).join()].join("|"); const cocina = de("preparando");
  const marcar = (cual: string) => { const b = botones.find((x) => x.value === cual)!; if (document.body.dataset.ver !== cual) b.dataset.nuevo = ""; };
  if (antes && ahora.length > antes.length) marcar("mesero"); if (cocinaAntes && cocina.length > cocinaAntes.length) marcar("cocina");
  antes = ahora; cocinaAntes = cocina;
  marcos.cliente.contentWindow!.postMessage({ mira: true }, "*"); // que el sello de la comanda cambie al momento
}
despues(); for (const b of botones) delete b.dataset.nuevo;
marcos.cliente.src = `carta/carta.html?sucursal=cubitos&mesa=${MESA}&codigo=muestra`; marcos.mesero.src = "pantallas.html?ver=mesas"; marcos.cocina.src = "pantallas.html?ver=cocina";
