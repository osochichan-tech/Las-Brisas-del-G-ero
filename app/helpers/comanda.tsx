// =============================================================================
// comanda — Un pedido de mesa: cómo se revisa y cómo se arma.
//
// El teléfono solo dice QUÉ platillo, cuántos y la nota. El nombre y el precio
// los pone el servidor leyendo la carta: así nadie puede mandar un pulpo a $1.
// Son funciones puras (reciben datos, regresan datos): ver comanda.spec.
// =============================================================================
import { z } from "zod";
import { opcionesDe } from "./opciones";

export const SUCURSALES = { cubitos: "Cubitos", plutarco: "Plutarco" } as const;
export type Sucursal = keyof typeof SUCURSALES;

export const sucursalSchema = z.enum(["cubitos", "plutarco"]);

// ---------- Lo que manda el teléfono ----------

// Lo que viene dentro del QR de cada mesa
export const mesaSchema = z.object({
  sucursal: sucursalSchema,
  mesa: z.number().int().min(1).max(99),
  codigo: z.string().regex(/^[a-z0-9]{4,12}$/),
});

const envioSchema = mesaSchema.extend({
  folio: z.uuid(),
  lineas: z
    .array(
      z.object({
        id: z.number().int(),
        tamano: z.string().max(40).nullable(),
        opcion: z.string().max(80).nullable(),
        cantidad: z.number().int().min(1).max(50),
        nota: z.string().trim().max(140),
      }),
    )
    .min(1)
    .max(40),
});

export type Envio = z.infer<typeof envioSchema>;

/** El cuerpo de la petición ya revisado, o null si no es lo que esperamos. */
export function leer<T extends z.ZodType>(texto: string, schema: T): z.infer<T> | null {
  if (texto.length > 20_000) return null;
  try {
    return schema.safeParse(JSON.parse(texto)).data ?? null;
  } catch {
    return null; // no era JSON
  }
}

export const leerEnvio = (texto: string): Envio | null => leer(texto, envioSchema);

// ---------- La comanda ya armada ----------

// Como viene de Supabase (ver platillosPorId en cartaSupabase)
export type PlatilloCarta = {
  id: number;
  nombre: string;
  detalle: string | null;
  precios: number[];
  categorias: { nombre: string; tamanos: string[] | null };
};

// Como se guarda en orders.items: igual que los pedidos de la página, más la nota
export type LineaComanda = { itemId: number; name: string; size: string | null; price: number; qty: number; note: string };

/** Los renglones con nombre y precio, o null si algo ya no está como en la carta. */
export function armarLineas(pedidas: Envio["lineas"], carta: PlatilloCarta[]): LineaComanda[] | null {
  const lineas: LineaComanda[] = [];
  for (const pedida of pedidas) {
    const platillo = carta.find((p) => p.id === pedida.id);
    const linea = platillo && armarLinea(pedida, platillo);
    if (!linea) return null;
    lineas.push(linea);
  }
  return lineas;
}

function armarLinea({ tamano, opcion, cantidad, nota }: Envio["lineas"][number], platillo: PlatilloCarta): LineaComanda | null {
  const { categorias: categoria, precios } = platillo;

  // Si da a escoger tiene que venir una de sus opciones; si no, ninguna
  const opciones = opcionesDe(platillo, categoria)?.opciones ?? [];
  const elegida = opciones.find((o) => o.texto === opcion);
  if (opciones.length ? !elegida : opcion) return null;

  // Con varios precios hay que decir el tamaño (indexOf da -1 si no existe, y ahí no hay precio)
  if (precios.length > 1 && !tamano) return null;
  const precio = precios[tamano ? (categoria.tamanos ?? []).indexOf(tamano) : 0];
  if (precio == null) return null;

  return {
    itemId: platillo.id,
    name: `${categoria.nombre} · ${elegida?.nombre ?? platillo.nombre}`,
    size: tamano,
    price: precio,
    qty: cantidad,
    note: nota,
  };
}

/** "Camarones · Al ajillo" → ["Camarones", "Al ajillo"]. Si el platillo ya dice su categoría, no se repite. */
export function enPartes(nombre: string): [categoria: string, platillo: string] {
  const corte = nombre.indexOf(" · ");
  if (corte < 0) return ["", nombre];
  const categoria = nombre.slice(0, corte);
  const platillo = nombre.slice(corte + 3);
  const singular = categoria.replace(/s$/, "").toLowerCase();
  return [platillo.toLowerCase().startsWith(singular) ? "" : categoria, platillo];
}

export const pesos = (cantidad: number) => `$${cantidad.toLocaleString("es-MX")}`;

export const totalDe = (lineas: LineaComanda[]) => lineas.reduce((suma, l) => suma + l.price * l.qty, 0);

/** Los renglones como los espera la página (ver js/mesa.js). */
export const paraElTelefono = (lineas: LineaComanda[]) =>
  lineas.map((l) => ({ cantidad: l.qty, nombre: l.name, tamano: l.size, precio: l.price, nota: l.note }));
