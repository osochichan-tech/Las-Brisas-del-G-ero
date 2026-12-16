/* =============================================================
   rls.mjs — Prueba las reglas de acceso de la base de datos

   Uso (desde la raíz del proyecto):  node pruebas/rls.mjs

   Se hace pasar por un visitante cualquiera (solo la clave pública,
   sin sesión) y comprueba que:
     1. puede LEER toda la carta;
     2. NO puede agregar, cambiar ni borrar platillos.
   ============================================================= */

import { SUPABASE_URL, SUPABASE_CLAVE_PUBLICA } from "../js/supabase-config.js";

const API = `${SUPABASE_URL}/rest/v1`;
const CABECERAS = { apikey: SUPABASE_CLAVE_PUBLICA, "Content-Type": "application/json" };

let fallas = 0;
function revisar(condicion, descripcion) {
  console.log(`${condicion ? "✓" : "✗"} ${descripcion}`);
  if (!condicion) fallas++;
}

async function leer(tabla, consulta = "select=*") {
  const r = await fetch(`${API}/${tabla}?${consulta}`, { headers: CABECERAS });
  if (!r.ok) throw new Error(`${tabla}: ${r.status} ${await r.text()}`);
  return r.json();
}

try {
  // ---------- 1. Lectura ----------
  const grupos = await leer("grupos");
  const categorias = await leer("categorias");
  const platillos = await leer("platillos", "select=*&order=id");
  revisar(grupos.length === 13, `lee 13 grupos (hay ${grupos.length})`);
  revisar(categorias.length === 26, `lee 26 categorías (hay ${categorias.length})`);
  revisar(platillos.length === 150, `lee 150 platillos (hay ${platillos.length})`);

  const muestra = platillos[0];
  revisar(
    muestra && typeof muestra.nombre === "string" && Array.isArray(muestra.precios) && muestra.categoria_id,
    "un platillo trae nombre, precios y categoría"
  );

  // ---------- 2. Escritura sin sesión: todo debe rechazarse ----------
  const agregar = await fetch(`${API}/platillos`, {
    method: "POST",
    headers: CABECERAS,
    body: JSON.stringify({ categoria_id: "entradas", nombre: "Intruso", precios: [1], orden: 999 }),
  });
  revisar(!agregar.ok, `no puede agregar (respuesta ${agregar.status})`);

  // PATCH y DELETE con RLS no dan error: simplemente no encuentran filas
  // que tengan permiso de tocar. Por eso se revisa que NADA haya cambiado.
  await fetch(`${API}/platillos?id=eq.${muestra.id}`, {
    method: "PATCH",
    headers: CABECERAS,
    body: JSON.stringify({ precios: [1] }),
  });
  await fetch(`${API}/platillos?id=eq.${muestra.id}`, { method: "DELETE", headers: CABECERAS });

  const despues = await leer("platillos", "select=id,precios&order=id");
  revisar(despues.length === 150, `siguen siendo 150 platillos (hay ${despues.length})`);
  revisar(
    JSON.stringify(despues[0].precios) === JSON.stringify(muestra.precios),
    `el precio de "${muestra.nombre}" no cambió (${muestra.precios})`
  );

  // La lista de administradores no se ve sin sesión
  const admins = await leer("administradores");
  revisar(admins.length === 0, "no puede ver quién es administrador");
} catch (error) {
  console.log(`✗ ${error.message}`);
  fallas++;
}

console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
process.exit(fallas ? 1 : 0);
