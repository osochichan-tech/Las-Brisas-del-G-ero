// =============================================================================
// aparatos — Las tabletas y teléfonos vinculados al restaurante. Solo servidor.
//
// Funciona como WhatsApp Web: el dueño saca un pase en su pantalla, el otro
// aparato lo usa una sola vez y a cambio recibe una llave, que guarda en una
// cookie. Así nadie tiene que dejar abierta la cuenta del dueño en la cocina.
//
// De los pases y las llaves se guarda nada más su huella (sha-256): de la huella
// no se puede regresar a la llave, así que ver la base de datos no deja entrar.
// =============================================================================
import { createHash, randomBytes } from "crypto";
import { invalidateQuery, publishQuery } from "@floot/realtime";
import { customAlphabet } from "nanoid";
import type { Sucursal } from "./comanda";
import { db } from "./db";
import type { Aparato, Puesto } from "./puestos";

const MINUTOS = 10; // lo que dura un pase: el tiempo de ir por la tableta
const COOKIE = "brisas_aparato";
const DURA_LA_COOKIE = 400 * 24 * 60 * 60; // 400 días, lo más que acepta un navegador. Se renueva cada vez que se abre la pantalla

// Sin 0/o ni 1/l/i, para que nadie se confunda al teclearlo. Con 8 letras hay más de 800 mil millones de pases:
// en los 10 minutos que dura uno, nadie lo adivina.
const paseNuevo = customAlphabet("23456789abcdefghjkmnpqrstuvwxyz", 8);
const huella = (secreto: string) => createHash("sha256").update(secreto).digest("hex");

export type Vinculado = { id: number; nombre: string; puesto: Puesto; visto: string };

/** Los aparatos vinculados de una sucursal. */
export async function leerAparatos(sucursal: Sucursal): Promise<Vinculado[]> {
  const filas = await db
    .selectFrom("aparatos")
    .select(["id", "nombre", "puesto", "vistoAt"])
    .where("sucursal", "=", sucursal)
    .where("llaveHash", "is not", null)
    .orderBy("id")
    .execute();
  return filas.map(({ id, nombre, puesto, vistoAt }) => ({ id, nombre, puesto: puesto as Puesto, visto: vistoAt.toISOString() }));
}

/** Un pase para un aparato más. Es la única vez que se ve completo: en la base queda su huella. */
export async function crearPase(aparato: Aparato & { nombre: string }) {
  // De paso se borran los que nadie usó a tiempo
  await db.deleteFrom("aparatos").where("llaveHash", "is", null).where("paseVence", "<", new Date()).execute();

  const codigo = paseNuevo();
  const { id } = await db
    .insertInto("aparatos")
    .values({ ...aparato, paseHash: huella(codigo), paseVence: new Date(Date.now() + MINUTOS * 60_000) })
    .returning("id")
    .executeTakeFirstOrThrow();
  return { id, codigo, minutos: MINUTOS };
}

/** Cambia un pase por una llave, o null si ya se usó, ya venció o no existe. */
export async function vincular(request: Request, pase: string) {
  const llave = randomBytes(32).toString("base64url");
  // Todo en una sola instrucción: si dos aparatos mandan el mismo pase a la vez, solo entra uno
  const aparato = await db
    .updateTable("aparatos")
    .set({ paseHash: null, paseVence: null, llaveHash: huella(llave), vistoAt: new Date() })
    .where("paseHash", "=", huella(pase))
    .where("paseVence", ">", new Date())
    .returning(["puesto", "sucursal"])
    .executeTakeFirst();
  if (!aparato) return null;

  // Si ya estaba vinculado (cambió de puesto), el mismo aparato no debe salir dos veces en la lista
  const anterior = llaveDe(request);
  if (anterior) await db.deleteFrom("aparatos").where("llaveHash", "=", huella(anterior)).execute();

  await avisarAlDueno(aparato.sucursal as Sucursal);
  return { aparato: aparato as Aparato, llave };
}

/** Qué aparato hace la petición, o null si no está vinculado o el dueño ya lo quitó. De paso anota que se usó. */
export async function aparatoDe(request: Request): Promise<(Aparato & { id: number; nombre: string }) | null> {
  const llave = llaveDe(request);
  if (!llave) return null;
  const fila = await db
    .updateTable("aparatos")
    .set({ vistoAt: new Date() })
    .where("llaveHash", "=", huella(llave))
    .returning(["id", "nombre", "puesto", "sucursal"])
    .executeTakeFirst();
  return (fila as Aparato & { id: number; nombre: string }) ?? null;
}

/** Lo desvincula. Las pantallas de esa sucursal vuelven a leer, y a la que se quitó ya no la dejan. */
export async function quitarAparato(sucursal: Sucursal, id: number) {
  await db.deleteFrom("aparatos").where("id", "=", id).where("sucursal", "=", sucursal).execute();
  await avisarAlDueno(sucursal);
  await invalidateQuery(["tablero", sucursal]).catch((error: unknown) => console.error("quitarAparato:", error));
}

const avisarAlDueno = async (sucursal: Sucursal) =>
  publishQuery(["aparatos", sucursal], await leerAparatos(sucursal)).catch((error: unknown) => console.error("avisarAlDueno:", error));

// ---------- La cookie ----------

const llaveDe = (request: Request) => request.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`))?.[1];

/** HttpOnly: ni la propia página la puede leer. Secure: solo viaja cifrada. SameSite: otros sitios no la pueden usar. */
export const conLlave = (respuesta: Response, llave: string) => {
  respuesta.headers.set("Set-Cookie", `${COOKIE}=${llave}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${DURA_LA_COOKIE}`);
  return respuesta;
};

/** Le da otros 400 días a la llave con la que entró. */
export const renovarLlave = (request: Request, respuesta: Response) => conLlave(respuesta, llaveDe(request)!);
