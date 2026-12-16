/* =============================================================
   rls.mjs — Prueba las reglas de acceso de la base de datos

   Uso (desde la raíz del proyecto):
     node pruebas/rls.mjs
     PRUEBA_SINPERMISO_CORREO=... PRUEBA_SINPERMISO_CLAVE=... node pruebas/rls.mjs

   1. Como visitante cualquiera (solo la clave pública, sin sesión):
      puede LEER toda la carta y NO puede agregar, cambiar ni borrar.
   2. Con las variables de arriba, lo mismo pero con sesión iniciada
      de una cuenta que NO es administradora: tener cuenta no basta.
      Además intenta hacerse administradora a sí misma.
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

// Intenta agregar, cambiar y borrar un platillo; nada debe cambiar
async function intentarEscribir(cabeceras, muestra) {
  const agregar = await fetch(`${API}/platillos`, {
    method: "POST",
    headers: cabeceras,
    body: JSON.stringify({ categoria_id: "entradas", nombre: "Intruso", precios: [1], orden: 999 }),
  });
  revisar(!agregar.ok, `   no puede agregar (respuesta ${agregar.status})`);

  // PATCH y DELETE con RLS no dan error: simplemente no encuentran filas
  // que tengan permiso de tocar. Por eso se revisa que NADA haya cambiado.
  await fetch(`${API}/platillos?id=eq.${muestra.id}`, {
    method: "PATCH",
    headers: cabeceras,
    body: JSON.stringify({ precios: [1] }),
  });
  await fetch(`${API}/platillos?id=eq.${muestra.id}`, { method: "DELETE", headers: cabeceras });

  const despues = await leer("platillos", "select=id,precios&order=id");
  revisar(despues.length === 150, `   siguen siendo 150 platillos (hay ${despues.length})`);
  revisar(
    JSON.stringify(despues[0].precios) === JSON.stringify(muestra.precios),
    `   el precio de "${muestra.nombre}" no cambió (${muestra.precios})`
  );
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
  console.log("Sin sesión:");
  await intentarEscribir(CABECERAS, muestra);
  const admins = await leer("administradores");
  revisar(admins.length === 0, "   no puede ver quién es administrador");

  // ---------- 3. Con sesión, pero sin ser administrador ----------
  const { PRUEBA_SINPERMISO_CORREO: correo, PRUEBA_SINPERMISO_CLAVE: clave } = process.env;
  if (!correo || !clave) {
    console.log("(Se omite la prueba con sesión: faltan PRUEBA_SINPERMISO_CORREO y PRUEBA_SINPERMISO_CLAVE)");
  } else {
    console.log("Con sesión de una cuenta que NO es administradora:");
    const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: CABECERAS,
      body: JSON.stringify({ email: correo, password: clave }),
    });
    const sesion = await r.json();
    revisar(r.ok && sesion.access_token, "   inicia sesión");
    // Con sesión, cada petición lleva el "token" que dice quién eres
    const conSesion = { ...CABECERAS, Authorization: `Bearer ${sesion.access_token}` };
    await intentarEscribir(conSesion, muestra);

    // ¿Y si intenta ponerse a sí misma en la lista de administradores?
    const colarse = await fetch(`${API}/administradores`, {
      method: "POST",
      headers: conSesion,
      body: JSON.stringify({ user_id: sesion.user.id }),
    });
    revisar(!colarse.ok, `   no puede hacerse administradora (respuesta ${colarse.status})`);
  }
} catch (error) {
  console.log(`✗ ${error.message}`);
  fallas++;
}

console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
process.exit(fallas ? 1 : 0);
