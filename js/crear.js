/* =============================================================
   crear.js — Crear un elemento de la página en un solo renglón

     crear("p", "linea__nombre", "Empanada")
       → <p class="linea__nombre">Empanada</p>

   El texto entra con textContent y no con innerHTML. Así, si algún día un
   nombre de platillo trae algo como "<script>", se muestra como texto y
   nunca se ejecuta. Es una buena costumbre de seguridad.
   ============================================================= */

export function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}
