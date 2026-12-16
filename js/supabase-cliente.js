/* ==========================================================================
   supabase-cliente.js — La conexión con Supabase que usa el panel
   --------------------------------------------------------------------------
   Vive en su propio archivo porque la usan dos módulos: admin.js (sesión)
   y panel-precios.js (editar la carta). Si cada uno creara su cliente,
   habría dos sesiones peleándose por el mismo lugar del navegador.
   ========================================================================== */

// Librería oficial de Supabase, con versión FIJA: si saliera una versión
// nueva con cambios, el panel no se rompería solo.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm";
import { SUPABASE_URL, SUPABASE_CLAVE_PUBLICA } from "./supabase-config.js";

/* ---------- "Recordarme" ----------
   Supabase guarda la sesión donde le digamos. Le damos un "almacén" que
   elige entre dos lugares del navegador:
     · localStorage   → dura aunque cierres el navegador (Recordarme ✓)
     · sessionStorage → se borra al cerrar la pestaña  (computadora compartida)
   La elección se guarda para que, al renovar la sesión, siga en el mismo lugar. */
export const CLAVE_RECORDARME = "brisas-recordarme";
export const quiereRecordar = () => localStorage.getItem(CLAVE_RECORDARME) !== "no";

const almacenSesion = {
  getItem: (clave) => localStorage.getItem(clave) ?? sessionStorage.getItem(clave),
  setItem: (clave, valor) => {
    const [usar, limpiar] = quiereRecordar() ? [localStorage, sessionStorage] : [sessionStorage, localStorage];
    usar.setItem(clave, valor);
    limpiar.removeItem(clave);
  },
  removeItem: (clave) => {
    localStorage.removeItem(clave);
    sessionStorage.removeItem(clave);
  },
};

export const cliente = createClient(SUPABASE_URL, SUPABASE_CLAVE_PUBLICA, {
  auth: { storage: almacenSesion },
});
