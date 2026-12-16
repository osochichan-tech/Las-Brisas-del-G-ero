/* =============================================================
   supabase-config.js — Dirección del proyecto y clave PÚBLICA

   ¿Por qué esta clave sí se sube a GitHub?
   La clave "publishable" está hecha para vivir en el navegador:
   cualquiera que abra la página puede verla, y no pasa nada.
   Lo que protege los datos son las reglas de la base de datos
   (Row Level Security, ver supabase/migraciones/001_carta.sql).

   Lo que NUNCA va aquí ni en ningún archivo del repo:
   la clave secreta (service_role / sb_secret_...) ni la
   contraseña de la base de datos. Esas se saltan todas las reglas.
   ============================================================= */

export const SUPABASE_URL = "https://fyvfotjzyuhtqjreghuz.supabase.co";
export const SUPABASE_CLAVE_PUBLICA = "sb_publishable_lFCvh25t6BBwaq599JWJuQ_Sp3pc-OB";
