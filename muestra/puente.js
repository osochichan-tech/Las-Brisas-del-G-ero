// Va antes que todo en cada pantalla: lo que pediría por internet se lo pide a la página de afuera.
(() => {
  // Lo que guarda el teléfono vive aquí y no en tu navegador. Al ir a la página de pago y regresar viaja en window.name, que no se borra
  const guardado = window.name ? JSON.parse(window.name) : {}; const mapas = {};
  const memoria = (m) => ({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), clear: () => m.clear() });
  for (const cual of ["localStorage", "sessionStorage"]) Object.defineProperty(window, cual, { value: memoria((mapas[cual] = new Map(guardado[cual]))), configurable: true });
  addEventListener("pagehide", () => { window.name = JSON.stringify(Object.fromEntries(Object.entries(mapas).map(([cual, m]) => [cual, [...m]]))); });
  localStorage.setItem("brisas-sucursal", "cubitos");
  const esperan = new Map(); let turno = 0; let cable;
  addEventListener("message", ({ source, data }) => {
    if (source !== parent) return;
    if (data.para) { esperan.get(data.para)?.(data); esperan.delete(data.para); }
    else if (data.canal) cable?.onmessage({ data: data.datos });
    else if (data.mira) document.dispatchEvent(new Event("visibilitychange"));
  });
  const deVerdad = window.fetch;
  window.fetch = async (url, init = {}) => {
    const u = new URL(url, location.href);
    if (!u.pathname.startsWith("/_api/") && !u.host.endsWith("supabase.co")) return deVerdad(url, init);
    const { estado, cuerpo } = await new Promise((ok) => { const id = ++turno; esperan.set(id, ok); parent.postMessage({ id, ruta: u.pathname + u.search, metodo: init.method ?? "GET", cuerpo: init.body ?? "" }, "*"); });
    return new Response(cuerpo, { status: estado, headers: { "content-type": "application/json" } });
  };
  window.EventSource = class { constructor() { cable = this; setTimeout(() => this.onopen?.(), 30); } close() {} };
  // La muestra no puede pedir que la pantalla no se apague, y no le hace falta
  Object.defineProperty(navigator, "wakeLock", { value: undefined, configurable: true });
  const nota = (texto) => parent.postMessage({ nota: texto }, "*");
  window.print = () => nota("Aquí no se puede imprimir. En la app de verdad salen 4 códigos por hoja.");
  window.open = () => (nota("En la app de verdad se abre la ventana de Google."), null);
  addEventListener("click", (e) => { const a = e.target.closest?.("a[href]"); if (!a || a.getAttribute("href").startsWith("#")) return; if (/^https?:/.test(a.getAttribute("href")) || a.hasAttribute("target") || a.href.includes("carta/") ) { e.preventDefault(); nota(a.href.includes("wa.me") ? "En la app de verdad esto abre WhatsApp." : "En la muestra este enlace no lleva a ningún lado."); } }, true);
})();
