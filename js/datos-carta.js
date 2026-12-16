/* ==========================================================================
   datos-carta.js — Trae la carta de Supabase (o del respaldo en JSON)
   --------------------------------------------------------------------------
   Lo usan la carta pública y, más adelante, el panel del dueño.

   cargarCarta() devuelve SIEMPRE la misma forma que data/carta.json:
     { grupos: [{id, nombre}],
       categorias: [{id, grupo, nombre, tamanos?, nota?, platillos: [...]}],
       origen: "supabase" | "respaldo" }
   Así el código que dibuja la carta no necesita saber de dónde vino.

   ¿Por qué fetch y no la librería de Supabase?
   Para LEER basta con la API REST de Supabase (una URL por tabla). La
   librería pesa ~50 KB y solo la necesitaremos en el panel, para el login.
   ========================================================================== */

import { SUPABASE_URL, SUPABASE_CLAVE_PUBLICA } from "./supabase-config.js";

const RUTA_RESPALDO = "data/carta.json";
const ESPERA_MAXIMA = 5000; // ms. Si Supabase tarda más, usamos el respaldo.

export async function cargarCarta() {
  try {
    return { ...(await desdeSupabase()), origen: "supabase" };
  } catch (error) {
    console.warn("Supabase no respondió; se usa la carta de respaldo.", error);
    return { ...(await desdeRespaldo()), origen: "respaldo" };
  }
}


/* ---------- Supabase ---------- */

async function desdeSupabase() {
  // AbortController permite cancelar un fetch. Si en 5 s no hay respuesta,
  // cancelamos las tres peticiones y saltamos al respaldo.
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), ESPERA_MAXIMA);

  try {
    // Promise.all lanza las tres peticiones al mismo tiempo (no una tras otra)
    const [grupos, categorias, platillos] = await Promise.all([
      leerTabla("grupos", "select=id,nombre&order=orden", control.signal),
      leerTabla("categorias", "select=id,grupo_id,nombre,tamanos,nota&order=orden", control.signal),
      leerTabla("platillos", "select=id,categoria_id,nombre,detalle,precios&order=categoria_id,orden", control.signal),
    ]);
    return armarCarta(grupos, categorias, platillos);
  } finally {
    clearTimeout(temporizador);
  }
}

async function leerTabla(tabla, consulta, signal) {
  const respuesta = await fetch(`${SUPABASE_URL}/rest/v1/${tabla}?${consulta}`, {
    headers: { apikey: SUPABASE_CLAVE_PUBLICA },
    signal,
  });
  if (!respuesta.ok) throw new Error(`${tabla}: HTTP ${respuesta.status}`);
  return respuesta.json();
}

// La base de datos guarda tres tablas "planas". Aquí las juntamos en la
// forma anidada del JSON: cada categoría con su lista de platillos.
// La exportamos porque el panel la reutiliza con los datos que lee él.
export function armarCarta(grupos, categorias, platillos) {
  // Un Map agrupa los platillos por categoría: así, en vez de recorrer los
  // 150 platillos por cada una de las 26 categorías, los recorremos una vez.
  const porCategoria = new Map();
  for (const p of platillos) {
    if (!porCategoria.has(p.categoria_id)) porCategoria.set(p.categoria_id, []);
    const platillo = { id: p.id, nombre: p.nombre, precios: p.precios };
    if (p.detalle) platillo.detalle = p.detalle;
    porCategoria.get(p.categoria_id).push(platillo);
  }

  if (!grupos.length || !platillos.length) throw new Error("La carta llegó vacía");

  return {
    grupos,
    categorias: categorias.map((c) => {
      const categoria = { id: c.id, grupo: c.grupo_id, nombre: c.nombre };
      if (c.tamanos) categoria.tamanos = c.tamanos;
      if (c.nota) categoria.nota = c.nota;
      categoria.platillos = porCategoria.get(c.id) || [];
      return categoria;
    }),
  };
}


/* ---------- Respaldo ---------- */

async function desdeRespaldo() {
  const respuesta = await fetch(RUTA_RESPALDO);
  // fetch solo marca error si no hay red; un 404 hay que revisarlo a mano
  if (!respuesta.ok) throw new Error(`Respaldo: HTTP ${respuesta.status}`);
  return respuesta.json();
}
