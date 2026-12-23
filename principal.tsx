import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import "./app/base.css";
import { AuthProvider } from "./app/helpers/useAuth";
import MesasPage from "./app/pages/mesas";
import CocinaPage from "./app/pages/cocina";
import BarraPage from "./app/pages/barra";
import CodigosPage from "./app/pages/mesas.qr";
import LoginPage from "./app/pages/login";
import AdminPage from "./app/pages/admin";
const cliente = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={cliente}><AuthProvider><BrowserRouter><Routes>
    <Route path="/mesas" element={<MesasPage />} /><Route path="/cocina" element={<CocinaPage />} /><Route path="/barra" element={<BarraPage />} />
    <Route path="/mesas/qr" element={<CodigosPage />} /><Route path="/login" element={<LoginPage />} /><Route path="/admin" element={<AdminPage />} />
  </Routes></BrowserRouter></AuthProvider></QueryClientProvider>,
);
