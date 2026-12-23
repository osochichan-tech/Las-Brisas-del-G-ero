import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AdminRoute } from "../components/ProtectedRoute";
import { FlootRealtimeProvider, useLiveQuery, useRealtimeConnectionStatus } from "../components/FlootRealtimeProvider";
import { getAdminData } from "../endpoints/admin/data_GET.schema";
import { postAdminUpdate } from "../endpoints/admin/update_POST.schema";
import { getAdminMenu } from "../endpoints/admin/menu_GET.schema";
import { useAuth } from "../helpers/useAuth";
import styles from "./admin.module.css";

const LOGO = "/_cdn/static/3fe4e4aa-74ed-4bf9-b8cc-5fe3d3efda33-logo.png";
type Tab = "pedidos" | "reservaciones" | "resenas" | "carta" | "numeros";
const BRANCH: Record<string, string> = { cubitos: "Cubitos", plutarco: "Plutarco" };
const money = (n: number) => `$${n.toLocaleString("es-MX")}`;
const when = (d: Date) =>
  new Date(d).toLocaleString("es-MX", { timeZone: "America/Mexico_City", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const waLink = (phone: string) => `https://wa.me/52${phone.replace(/\D/g, "").slice(-10)}`;

export default function AdminPage() {
  return (
    <AdminRoute>
      <FlootRealtimeProvider>
        <Dashboard />
      </FlootRealtimeProvider>
    </AdminRoute>
  );
}

function Dashboard() {
  const [tab, setTab] = useState<Tab>("pedidos");
  const { authState } = useAuth();
  const status = useRealtimeConnectionStatus();
  const orders = useLiveQuery({ queryKey: ["admin-orders"], queryFn: () => getAdminData("orders") });
  const reservations = useLiveQuery({ queryKey: ["admin-reservations"], queryFn: () => getAdminData("reservations") });
  const reviews = useLiveQuery({ queryKey: ["admin-reviews"], queryFn: () => getAdminData("reviews") });

  const newOrders = orders.data?.orders.filter((o) => o.status === "nuevo").length ?? 0;
  const pendingRes = reservations.data?.reservations.filter((r) => r.status === "pendiente").length ?? 0;
  const pendingRev = reviews.data?.reviews.filter((r) => r.status === "pendiente").length ?? 0;

  // Sonido + título parpadeante cuando entra un pedido nuevo
  const prevNew = useRef<number | null>(null);
  useEffect(() => {
    if (prevNew.current !== null && newOrders > prevNew.current) {
      try {
        const ctx = new AudioContext();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.15, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
        o.connect(g).connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + 0.6);
      } catch {
        /* sin sonido */
      }
    }
    prevNew.current = newOrders;
    document.title = newOrders > 0 ? `(${newOrders}) Pedidos nuevos · Panel` : "Panel · Las Brisas del Güero";
  }, [newOrders]);

  const logout = async () => {
    await fetch("/_api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.href = "/";
  };

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "pedidos", label: "Pedidos", count: newOrders },
    { id: "reservaciones", label: "Reservaciones", count: pendingRes },
    { id: "resenas", label: "Reseñas", count: pendingRev },
    { id: "carta", label: "Carta y precios" },
    { id: "numeros", label: "Números" },
  ];

  return (
    <div className={styles.page}>
      <title>Panel · Las Brisas del Güero</title>
      <meta name="robots" content="noindex" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,800&family=Inter:wght@400;600;700&display=swap" />
      <header className={styles.top}>
        <a href="/" className={styles.brand}><img src={LOGO} alt="" /> <span>Panel</span></a>
        <span className={styles.live} data-on={status === "connected"}>
          <i /> {status === "connected" ? "En vivo" : "Conectando…"}
        </span>
        <span className={styles.user}>{authState.type === "authenticated" ? authState.user.email : ""}</span>
        <button type="button" className={styles.ghost} onClick={logout}>Salir</button>
      </header>

      <nav className={styles.tabs} role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={styles.tab} onClick={() => setTab(t.id)}>
            {t.label}
            {!!t.count && <span className={styles.badge} key={t.count}>{t.count}</span>}
          </button>
        ))}
      </nav>

      <main className={styles.main}>
        {tab === "pedidos" && <Orders data={orders.data?.orders} loading={orders.isPending} />}
        {tab === "reservaciones" && <Reservations data={reservations.data?.reservations} loading={reservations.isPending} />}
        {tab === "resenas" && <Reviews data={reviews.data?.reviews} loading={reviews.isPending} />}
        {tab === "carta" && <MenuEditor />}
        {tab === "numeros" && <Stats />}
      </main>
    </div>
  );
}

function useUpdate(key: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: postAdminUpdate,
    onSuccess: () => qc.invalidateQueries({ queryKey: [key] }),
  });
}

function Empty({ text }: { text: string }) {
  return <p className={styles.empty}>{text}</p>;
}

function Orders({ data, loading }: { data?: import("../endpoints/admin/data_GET.schema").AdminOrder[]; loading: boolean }) {
  const upd = useUpdate("admin-orders");
  if (loading) return <Empty text="Cargando pedidos…" />;
  if (!data?.length) return <Empty text="Aún no hay pedidos. Cuando alguien pida desde la página, aparecerá aquí al instante 🔔" />;
  const next: Record<string, { s: "preparando" | "listo" | "entregado"; label: string }> = {
    nuevo: { s: "preparando", label: "Empezar a preparar" },
    preparando: { s: "listo", label: "Marcar listo" },
    listo: { s: "entregado", label: "Entregado" },
  };
  return (
    <div className={styles.grid}>
      {data.map((o) => (
        <article key={o.id} className={styles.card} data-status={o.status}>
          <header className={styles.cardHead}>
            <strong>#{o.id} · {o.customerName}</strong>
            <span className={styles.pill} data-status={o.status}>{o.status}</span>
          </header>
          <p className={styles.meta}>{when(o.createdAt)} · {BRANCH[o.branch] ?? o.branch} · {o.mode === "recoger" ? "Para llevar" : "Para comer ahí"}</p>
          <ul className={styles.items}>
            {o.items.map((it, i) => (
              <li key={i}><span>{it.qty}×</span> {it.name}{it.size ? ` (${it.size})` : ""} <em>{money(it.price * it.qty)}</em></li>
            ))}
          </ul>
          {o.notes && <p className={styles.notes}>📝 {o.notes}</p>}
          <footer className={styles.cardFoot}>
            <strong className={styles.total}>{money(o.total)}</strong>
            <a href={waLink(o.phone)} target="_blank" rel="noopener noreferrer" className={styles.ghost}>WhatsApp</a>
            {next[o.status] && (
              <button type="button" className={styles.primary} disabled={upd.isPending} onClick={() => upd.mutate({ kind: "order", id: o.id, status: next[o.status].s })}>
                {next[o.status].label}
              </button>
            )}
            {o.status !== "cancelado" && o.status !== "entregado" && (
              <button type="button" className={styles.danger} onClick={() => upd.mutate({ kind: "order", id: o.id, status: "cancelado" })}>Cancelar</button>
            )}
          </footer>
        </article>
      ))}
    </div>
  );
}

function Reservations({ data, loading }: { data?: import("../endpoints/admin/data_GET.schema").AdminReservation[]; loading: boolean }) {
  const upd = useUpdate("admin-reservations");
  if (loading) return <Empty text="Cargando reservaciones…" />;
  if (!data?.length) return <Empty text="No hay reservaciones próximas." />;
  return (
    <div className={styles.grid}>
      {data.map((r) => (
        <article key={r.id} className={styles.card} data-status={r.status}>
          <header className={styles.cardHead}>
            <strong>{r.name} · {r.people} {r.people === 1 ? "persona" : "personas"}</strong>
            <span className={styles.pill} data-status={r.status}>{r.status}</span>
          </header>
          <p className={styles.big}>{when(r.reservedFor)}</p>
          <p className={styles.meta}>Sucursal {BRANCH[r.branch] ?? r.branch} · Tel. {r.phone}</p>
          {r.notes && <p className={styles.notes}>📝 {r.notes}</p>}
          <footer className={styles.cardFoot}>
            <a href={waLink(r.phone)} target="_blank" rel="noopener noreferrer" className={styles.ghost}>WhatsApp</a>
            {r.status === "pendiente" && (
              <button type="button" className={styles.primary} onClick={() => upd.mutate({ kind: "reservation", id: r.id, status: "confirmada" })}>Confirmar</button>
            )}
            {r.status !== "cancelada" && (
              <button type="button" className={styles.danger} onClick={() => upd.mutate({ kind: "reservation", id: r.id, status: "cancelada" })}>Cancelar</button>
            )}
          </footer>
        </article>
      ))}
    </div>
  );
}

function Reviews({ data, loading }: { data?: import("../endpoints/admin/data_GET.schema").AdminReview[]; loading: boolean }) {
  const upd = useUpdate("admin-reviews");
  const qc = useQueryClient();
  if (loading) return <Empty text="Cargando reseñas…" />;
  if (!data?.length) return <Empty text="Aún no hay reseñas." />;
  const set = (id: number, status: "publicada" | "rechazada") =>
    upd.mutate({ kind: "review", id, status }, { onSuccess: () => qc.invalidateQueries({ queryKey: ["reviews"] }) });
  return (
    <div className={styles.grid}>
      {data.map((r) => (
        <article key={r.id} className={styles.card} data-status={r.status}>
          <header className={styles.cardHead}>
            <strong>{r.name} · {"★".repeat(r.rating)}</strong>
            <span className={styles.pill} data-status={r.status}>{r.status}</span>
          </header>
          <p className={styles.quote}>“{r.text}”</p>
          {r.favoriteDish && <p className={styles.meta}>Favorito: {r.favoriteDish}</p>}
          <p className={styles.ai}>🤖 IA: {r.aiNote}</p>
          <footer className={styles.cardFoot}>
            {r.status !== "publicada" && <button type="button" className={styles.primary} onClick={() => set(r.id, "publicada")}>Publicar</button>}
            {r.status !== "rechazada" && <button type="button" className={styles.danger} onClick={() => set(r.id, "rechazada")}>Ocultar</button>}
          </footer>
        </article>
      ))}
    </div>
  );
}

function MenuEditor() {
  const qc = useQueryClient();
  const menu = useQuery({ queryKey: ["admin-menu"], queryFn: () => getAdminMenu() });
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<Record<number, string>>({});
  const upd = useMutation({
    mutationFn: postAdminUpdate,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-menu"] });
      qc.invalidateQueries({ queryKey: ["menu"] });
    },
  });
  if (menu.isPending) return <Empty text="Cargando la carta…" />;
  if (menu.isError) return <Empty text="No se pudo cargar la carta." />;
  const term = q.trim().toLowerCase();
  return (
    <div className={styles.menuWrap}>
      <input className={styles.search} placeholder="Buscar platillo…" value={q} onChange={(e) => setQ(e.target.value)} />
      <p className={styles.meta}>Cambia precios (separa tamaños con /), marca agotados o elige los favoritos que salen en el Inicio. Se ve al instante en la página.</p>
      {menu.data.categories.map((c) => {
        const items = c.items.filter((i) => !term || `${c.name} ${i.name}`.toLowerCase().includes(term));
        if (!items.length) return null;
        return (
          <section key={c.id} className={styles.menuCat}>
            <h3>{c.name}{c.sizeLabels && c.sizeLabels.length > 1 ? <small> ({c.sizeLabels.join(" / ")})</small> : null}</h3>
            {items.map((i) => {
              const value = draft[i.id] ?? i.prices.join(" / ");
              const parsed = value.split("/").map((s) => Number(s.trim().replace("$", "")));
              const valid = parsed.length > 0 && parsed.every((n) => Number.isInteger(n) && n >= 0 && n <= 20000);
              const changed = value !== i.prices.join(" / ");
              return (
                <div key={i.id} className={styles.menuRow} data-off={!i.isAvailable}>
                  <span className={styles.menuName}>{i.name}</span>
                  <input className={styles.price} value={value} aria-invalid={!valid} onChange={(e) => setDraft((d) => ({ ...d, [i.id]: e.target.value }))} aria-label={`Precio de ${i.name}`} />
                  {changed && (
                    <button type="button" className={styles.primary} disabled={!valid || upd.isPending}
                      onClick={() => upd.mutate({ kind: "menuItem", id: i.id, prices: parsed }, { onSuccess: () => setDraft((d) => { const n = { ...d }; delete n[i.id]; return n; }) })}>
                      Guardar
                    </button>
                  )}
                  <label className={styles.toggle}><input type="checkbox" checked={i.isAvailable} onChange={(e) => upd.mutate({ kind: "menuItem", id: i.id, isAvailable: e.target.checked })} /> Disponible</label>
                  <label className={styles.toggle}><input type="checkbox" checked={i.isFeatured} onChange={(e) => upd.mutate({ kind: "menuItem", id: i.id, isFeatured: e.target.checked })} /> Favorito</label>
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

function Stats() {
  const stats = useQuery({ queryKey: ["admin-stats"], queryFn: () => getAdminData("stats") });
  if (stats.isPending) return <Empty text="Calculando…" />;
  if (stats.isError) return <Empty text="No se pudieron calcular los números." />;
  const s = stats.data.stats;
  const kpis = [
    { label: "Pedidos (14 días)", value: String(s.totals.pedidos) },
    { label: "Ventas por la página", value: money(s.totals.ventas) },
    { label: "Reservaciones próximas", value: String(s.totals.reservaciones) },
    { label: "Reseñas por revisar", value: String(s.totals.resenasPendientes) },
  ];
  return (
    <div className={styles.stats}>
      <div className={styles.kpis}>
        {kpis.map((k) => (
          <div key={k.label} className={styles.kpi}><span>{k.label}</span><strong>{k.value}</strong></div>
        ))}
      </div>
      <div className={styles.chartCard}>
        <h3>Ventas por día</h3>
        <div className={styles.chart}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={s.days} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="rgba(246,238,223,0.08)" />
              <XAxis dataKey="day" tick={{ fill: "#b9b0a2", fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#b9b0a2", fontSize: 12 }} axisLine={false} tickLine={false} width={56} tickFormatter={(v) => `$${v}`} />
              <Tooltip cursor={{ fill: "rgba(246,238,223,0.05)" }} contentStyle={{ background: "#13243a", border: "1px solid rgba(227,176,98,0.4)", borderRadius: 12, color: "#f6eedf" }} formatter={(v) => money(Number(v ?? 0))} />
              <Bar dataKey="ventas" name="Ventas" fill="#f0714b" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className={styles.chartCard}>
        <h3>Lo más pedido por la página</h3>
        {s.topDishes.length === 0 ? (
          <p className={styles.meta}>Todavía no hay pedidos suficientes.</p>
        ) : (
          <ol className={styles.top}>
            {s.topDishes.map((d) => (
              <li key={d.name}>
                <span>{d.name}</span>
                <i style={{ width: `${(d.qty / s.topDishes[0].qty) * 100}%` }} />
                <strong>{d.qty}</strong>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

