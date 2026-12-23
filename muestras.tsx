// Abre una pantalla de muestra: /__muestra?pagina=mesas&n=0
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client"; import { MemoryRouter, Route, Routes } from "react-router"; import superjson from "superjson";
import "./app/base.css"; import { AuthProvider } from "./app/helpers/useAuth"; import { pending } from "./dobles/floot-examples";
import MesasPage from "./app/pages/mesas"; import CocinaPage from "./app/pages/cocina"; import BarraPage from "./app/pages/barra"; import CodigosPage from "./app/pages/mesas.qr"; import LoginPage from "./app/pages/login"; import AdminPage from "./app/pages/admin";
import mesas from "./app/pages/mesas.__example"; import cocina from "./app/pages/cocina.__example"; import barra from "./app/pages/barra.__example"; import admin from "./app/pages/admin.__example"; import qr from "./app/pages/mesas.qr.__example";
const q = new URLSearchParams(location.search); const pagina = q.get("pagina")!; const d = { mesas, cocina, barra, admin, "mesas.qr": qr }[pagina]!; const pantalla = d.screens[Number(q.get("n") ?? 0)];
const w = window as any; w.muestras = Object.entries({ mesas, cocina, barra, admin, "mesas.qr": qr }).flatMap(([p, x]) => x.screens.map((s, n) => ({ pagina: p, n, title: s.title }))); w.sinFixture = []; w.perdidos = [];
localStorage.clear(); for (const [k, v] of Object.entries(pantalla.storage ?? {})) localStorage.setItem(k, v);
let cable: any; const enVivo = { publish: (canal: string, datos: unknown) => (cable ? cable.onmessage({ data: superjson.stringify({ canal, datos }) }) : w.perdidos.push(canal)), disconnect() {} };
w.EventSource = class { onopen?: () => void; constructor() { cable = this; setTimeout(() => this.onopen?.(), 30); } close() {} };
window.fetch = async (a: any, b?: any) => {
  // Igual que Floot (leído de su código): la dirección llega sin dominio, el cuerpo es texto y el canal en vivo va dentro de { realtime }
  const p = { url: String(a), method: String(b?.method ?? "GET").toUpperCase(), body: b?.body }; const ruta = p.url.split("?")[0].replace("/_api/", "") + "_" + p.method; let f: any = { ...d.backend, ...pantalla.backend }[ruta];
  if (f === undefined) { w.sinFixture.push(ruta); return new Response("{}", { status: 501 }); }
  await new Promise((r) => setTimeout(r, 40)); if (f === pending) return new Promise<Response>(() => {});
  if (typeof f === "function") f = await f(p, { realtime: enVivo }); if (f?.httpError) return new Response(superjson.stringify({ error: "Error de muestra" }), { status: f.httpError });
  return new Response(superjson.stringify(f));
};
pantalla.realtime?.script?.(enVivo);
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } })}><AuthProvider><MemoryRouter initialEntries={[pantalla.route ?? "/" + pagina.replace(".", "/")]}><Routes>
    <Route path="/mesas" element={<MesasPage />} /><Route path="/cocina" element={<CocinaPage />} /><Route path="/barra" element={<BarraPage />} /><Route path="/mesas/qr" element={<CodigosPage />} /><Route path="/login" element={<LoginPage />} /><Route path="/admin" element={<AdminPage />} />
  </Routes></MemoryRouter></AuthProvider></QueryClientProvider>,
);
