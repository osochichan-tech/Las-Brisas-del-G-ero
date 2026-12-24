// Abre una pantalla de muestra: /__muestra?pagina=mesas&n=0. Con irA(n) se cambia a otra de la misma lista, como en Floot.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react"; import { createRoot } from "react-dom/client"; import { MemoryRouter, Route, Routes, useLocation } from "react-router"; import superjson from "superjson";
import "./app/base.css"; import { AuthProvider } from "./app/helpers/useAuth"; import { pending } from "./dobles/floot-examples";
import MesasPage from "./app/pages/mesas"; import CocinaPage from "./app/pages/cocina"; import BarraPage from "./app/pages/barra"; import CodigosPage from "./app/pages/mesas.qr"; import LoginPage from "./app/pages/login"; import AdminPage from "./app/pages/admin"; import AparatosPage from "./app/pages/aparatos"; import VincularPage from "./app/pages/vincular";
import mesas from "./app/pages/mesas.__example"; import cocina from "./app/pages/cocina.__example"; import barra from "./app/pages/barra.__example"; import admin from "./app/pages/admin.__example"; import qr from "./app/pages/mesas.qr.__example"; import aparatos from "./app/pages/aparatos.__example";
const q = new URLSearchParams(location.search); const pagina = q.get("pagina")!; const d = { mesas, cocina, barra, admin, "mesas.qr": qr, aparatos }[pagina]!; let pantalla = d.screens[Number(q.get("n") ?? 0)];
const w = window as any; w.muestras = Object.entries({ mesas, cocina, barra, admin, "mesas.qr": qr, aparatos }).flatMap(([p, x]) => x.screens.map((s, n) => ({ pagina: p, n, title: s.title }))); w.sinFixture = []; w.perdidos = [];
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

// Floot apaga la muestra en cuanto la app se va a otra dirección: de ahí en adelante contesta el sistema de verdad
function Encendida({ ruta, children }: { ruta: string; children: ReactNode }) {
  const { pathname } = useLocation();
  return pathname === ruta ? children : <p>Muestra apagada: {pathname}</p>;
}

const raiz = createRoot(document.getElementById("root")!); let parar: any;
w.irA = (n: number) => {
  parar?.(); pantalla = d.screens[n]; const ruta = pantalla.route ?? "/" + pagina.replace(".", "/");
  localStorage.clear(); for (const [k, v] of Object.entries(pantalla.storage ?? {})) localStorage.setItem(k, v);
  parar = pantalla.realtime?.script?.(enVivo);
  raiz.render(
    <QueryClientProvider key={n} client={new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } })}><AuthProvider><MemoryRouter initialEntries={[ruta]}><Encendida ruta={ruta}><Routes>
      <Route path="/mesas" element={<MesasPage />} /><Route path="/cocina" element={<CocinaPage />} /><Route path="/barra" element={<BarraPage />} /><Route path="/mesas/qr" element={<CodigosPage />} /><Route path="/login" element={<LoginPage />} /><Route path="/admin" element={<AdminPage />} /><Route path="/aparatos" element={<AparatosPage />} /><Route path="/vincular" element={<VincularPage />} />
    </Routes></Encendida></MemoryRouter></AuthProvider></QueryClientProvider>,
  );
};
w.irA(Number(q.get("n") ?? 0));
