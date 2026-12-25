// =============================================================================
// /admin — El panel del dueño: pedidos de la página, reservaciones, reseñas,
// la caja, la carta y los números. Lo de las mesas tiene sus propias pantallas
// (/mesas, /cocina y /barra).
// =============================================================================
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { BarraAviso } from "../components/BarraAviso";
import { Barras } from "../components/Barras";
import { BarraRestaurante } from "../components/BarraRestaurante";
import { Boton, BotonEnlace } from "../components/Boton";
import { Caja } from "../components/Caja";
import { Comanda } from "../components/Comanda";
import { useLiveQuery } from "../components/FlootRealtimeProvider";
import { Papel } from "../components/Papel";
import { Restaurante } from "../components/Restaurante";
import { Sello } from "../components/Sello";
import { Vacio } from "../components/Vacio";
import { getAdminData, type AdminOrder, type AdminReservation, type AdminReview } from "../endpoints/admin/data_GET.schema";
import { getAdminMenu } from "../endpoints/admin/menu_GET.schema";
import { postAdminUpdate } from "../endpoints/admin/update_POST.schema";
import { enPartes, pesos, SUCURSALES, type Sucursal } from "../helpers/comanda";
import { useAviso } from "../helpers/useAviso";
import { useTimbre } from "../helpers/useTimbre";
import styles from "./admin.module.css";

const PANEL_DE_LA_PAGINA = "https://las-brisas-del-g-ero.pages.dev/admin.html";

type Cambio = Parameters<typeof postAdminUpdate>[0];
type Guardar = (cambio: Cambio, texto: string, alReves?: Cambio) => void;
type Guardando = (kind: Cambio["kind"], id: number) => boolean;
type Seccion = "pedidos" | "reservaciones" | "resenas" | "caja" | "carta" | "numeros";

// Qué hay que volver a leer después de cambiar cada cosa
const LECTURAS: Record<Cambio["kind"], string[]> = {
  order: ["admin-orders"],
  reservation: ["admin-reservations"],
  review: ["admin-reviews", "reviews"],
  menuItem: ["admin-menu", "menu"],
};

const cuando = (hora: Date) =>
  hora.toLocaleString("es-MX", { timeZone: "America/Mexico_City", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
const sucursal = (clave: string) => SUCURSALES[clave as Sucursal] ?? clave;
const whatsapp = (telefono: string) => `https://wa.me/52${telefono.replace(/\D/g, "").slice(-10)}`;
// En el teléfono no caben todas las secciones: la que está abierta se recorre hasta que se vea
const traerALaVista = (boton: HTMLButtonElement | null) => boton?.scrollIntoView({ inline: "center", block: "nearest" });
const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export default function AdminPage() {
  return (
    <Restaurante>
      <Panel />
    </Restaurante>
  );
}

function Panel() {
  // La sección va en la dirección (/admin?ver=caja): al recargar te quedas donde estabas
  const [direccion, setDireccion] = useSearchParams();
  const { aviso, avisar, quitar } = useAviso();
  const { guardar, guardando } = useGuardar(avisar);

  const pedidos = useLiveQuery({ queryKey: ["admin-orders"], queryFn: () => getAdminData("orders") });
  const reservaciones = useLiveQuery({ queryKey: ["admin-reservations"], queryFn: () => getAdminData("reservations") });
  const resenas = useLiveQuery({ queryKey: ["admin-reviews"], queryFn: () => getAdminData("reviews") });

  // Lo que espera respuesta del dueño
  const nuevos = pedidos.data?.orders.filter((p) => p.status === "nuevo") ?? [];
  const porConfirmar = reservaciones.data?.reservations.filter((r) => r.status === "pendiente") ?? [];
  const porRevisar = resenas.data?.reviews.filter((r) => r.status === "pendiente") ?? [];

  const yaCargo = pedidos.data && reservaciones.data;
  const timbre = useTimbre(yaCargo && [...nuevos.map((p) => `nueva-pedido-${p.id}`), ...porConfirmar.map((r) => `nueva-reservacion-${r.id}`)], { insistir: true });

  const secciones: [Seccion, string, number][] = [
    ["pedidos", "Pedidos", nuevos.length],
    ["reservaciones", "Reservaciones", porConfirmar.length],
    ["resenas", "Reseñas", porRevisar.length],
    ["caja", "Caja", 0],
    ["carta", "Carta", 0],
    ["numeros", "Números", 0],
  ];
  const [seccion, nombreSeccion] = secciones.find(([clave]) => clave === direccion.get("ver")) ?? secciones[0];
  const pendientes = nuevos.length + porConfirmar.length;

  return (
    <>
      <title>{`${pendientes ? `(${pendientes}) ` : ""}Panel del dueño`}</title>
      <meta name="robots" content="noindex" />
      <BarraRestaurante pantalla="/admin" timbre={timbre} />

      <nav className={styles.secciones} aria-label="Secciones del panel">
        {secciones.map(([clave, nombre, porAtender]) => (
          <button
            key={clave}
            type="button"
            aria-current={seccion === clave}
            ref={seccion === clave ? traerALaVista : undefined}
            onClick={() => setDireccion({ ver: clave }, { replace: true })}
          >
            {nombre}
            {porAtender > 0 && <span className={styles.cuenta}>{porAtender}</span>}
          </button>
        ))}
      </nav>

      <main className={styles.panel}>
        <h2 className="oculto">{nombreSeccion}</h2>
        {seccion === "pedidos" && (
          <Lista de={pedidos.data?.orders} fallo={pedidos.isError} vacia="No hay pedidos de la página. Cuando llegue uno, suena el timbre y sale aquí. Los de las mesas están en Mesas.">
            {(p) => <Pedido key={p.id} pedido={p} guardar={guardar} ocupado={guardando("order", p.id)} />}
          </Lista>
        )}
        {seccion === "reservaciones" && (
          <Lista de={reservaciones.data?.reservations} fallo={reservaciones.isError} vacia="No hay reservaciones próximas.">
            {(r) => <Reservacion key={r.id} reservacion={r} guardar={guardar} ocupado={guardando("reservation", r.id)} />}
          </Lista>
        )}
        {seccion === "resenas" && (
          <Lista de={resenas.data?.reviews} fallo={resenas.isError} vacia="Todavía no hay reseñas.">
            {(r) => <Resena key={r.id} resena={r} guardar={guardar} ocupado={guardando("review", r.id)} />}
          </Lista>
        )}
        {seccion === "caja" && <Caja avisar={avisar} />}
        {seccion === "carta" && <Carta guardar={guardar} guardando={guardando} />}
        {seccion === "numeros" && <Numeros />}
      </main>
      <BarraAviso aviso={aviso} quitar={quitar} />
    </>
  );
}

/** Guarda un cambio, vuelve a leer la lista y avisa abajo. Con alReves, el aviso trae su "Deshacer". */
function useGuardar(avisar: ReturnType<typeof useAviso>["avisar"]) {
  const cache = useQueryClient();
  const { mutate, isPending, variables } = useMutation({
    mutationFn: (cambio: Cambio) => postAdminUpdate(cambio),
    networkMode: "always", // sin internet falla y avisa; si no, el cambio se quedaría esperando sin decir nada
    // Al regresar la promesa, el botón sigue ocupado hasta que la lista ya cambió
    onSuccess: (_, { kind }) => Promise.all(LECTURAS[kind].map((clave) => cache.invalidateQueries({ queryKey: [clave] }))),
    onError: () => avisar({ texto: "No se guardó. Revisa el internet." }),
  });

  const guardar: Guardar = (cambio, texto, alReves) =>
    mutate(cambio, { onSuccess: () => avisar({ texto, ...(alReves && { boton: "Deshacer", alTocar: () => mutate(alReves) }) }) });
  const guardando: Guardando = (kind, id) => isPending && variables.kind === kind && variables.id === id;
  return { guardar, guardando };
}

function Lista<T>({ de, fallo, vacia, children }: { de: T[] | undefined; fallo: boolean; vacia: string; children: (cosa: T) => ReactNode }) {
  if (!de) return <p className={styles.letrero}>{fallo ? "No se pudo leer. Revisa el internet." : "Cargando…"}</p>;
  if (de.length === 0) return <Vacio>{vacia}</Vacio>;
  return <div className={styles.papeles}>{de.map(children)}</div>;
}

// ---------- Pedidos ----------

const SIGUIENTE = {
  nuevo: { estado: "preparando", boton: "Empezar a preparar", aviso: "ya se está preparando" },
  preparando: { estado: "listo", boton: "Ya está listo", aviso: "ya está listo" },
  listo: { estado: "entregado", boton: "Ya se entregó", aviso: "ya se entregó" },
  entregado: null,
  cancelado: null,
} as const;

function Pedido({ pedido, guardar, ocupado }: { pedido: AdminOrder; guardar: Guardar; ocupado: boolean }) {
  const { id, customerName, phone, branch, mode, notes, items, total, status, createdAt } = pedido;
  const siguiente = SIGUIENTE[status];
  const pasar = (estado: AdminOrder["status"], texto: string) =>
    !ocupado && guardar({ kind: "order", id, status: estado }, `El pedido de ${customerName} ${texto}`, { kind: "order", id, status });

  return (
    <Comanda
      titulo={customerName}
      comanda={{ id, estado: status, lineas: items.map((i) => ({ ...i, note: "" })), total }}
      precios
      sello
      hora={
        <>
          <p>{cuando(createdAt)}</p>
          <p>{sucursal(branch)}, {mode === "recoger" ? "para llevar" : "para comer ahí"}</p>
          {notes && <p className={styles.nota}>{notes}</p>}
        </>
      }
    >
      {siguiente && <Boton aria-disabled={ocupado} onClick={() => pasar(siguiente.estado, siguiente.aviso)}>{siguiente.boton}</Boton>}
      <BotonEnlace tono="contorno" href={whatsapp(phone)} target="_blank" rel="noopener">WhatsApp</BotonEnlace>
      {siguiente && <Boton tono="texto" aria-disabled={ocupado} onClick={() => pasar("cancelado", "se canceló")}>Cancelar</Boton>}
    </Comanda>
  );
}

// ---------- Reservaciones ----------

const SELLO_RESERVACION = {
  pendiente: { tono: "pendiente", children: "Por confirmar" },
  confirmada: { tono: "azul", children: "Confirmada" },
  cancelada: { tono: "gastado", children: "Cancelada" },
} as const;

function Reservacion({ reservacion, guardar, ocupado }: { reservacion: AdminReservation; guardar: Guardar; ocupado: boolean }) {
  const { id, name, phone, branch, reservedFor, people, notes, status } = reservacion;
  const pasar = (estado: AdminReservation["status"], texto: string) =>
    !ocupado && guardar({ kind: "reservation", id, status: estado }, `La reservación de ${name} ${texto}`, { kind: "reservation", id, status });

  return (
    <Papel>
      <h3 className={styles.nombre}>{name}</h3>
      <p>{cuantos(people, "persona", "personas")} en {sucursal(branch)}</p>
      <p className={styles.dia}>{cuando(reservedFor)}</p>
      {notes && <p className={styles.nota}>{notes}</p>}
      <div className={styles.pie}>
        {status === "pendiente" && <Boton aria-disabled={ocupado} onClick={() => pasar("confirmada", "quedó confirmada")}>Confirmar</Boton>}
        <BotonEnlace tono="contorno" href={whatsapp(phone)} target="_blank" rel="noopener">WhatsApp</BotonEnlace>
        {status !== "cancelada" && <Boton tono="texto" aria-disabled={ocupado} onClick={() => pasar("cancelada", "se canceló")}>Cancelar</Boton>}
        <Sello {...SELLO_RESERVACION[status]} />
      </div>
    </Papel>
  );
}

// ---------- Reseñas ----------

const SELLO_RESENA = {
  pendiente: { tono: "pendiente", children: "Por revisar" },
  publicada: { tono: "azul", children: "Publicada" },
  rechazada: { tono: "gastado", children: "Oculta" },
} as const;

function Resena({ resena, guardar, ocupado }: { resena: AdminReview; guardar: Guardar; ocupado: boolean }) {
  const { id, name, rating, text, favoriteDish, status, aiNote } = resena;
  const pasar = (estado: AdminReview["status"], texto: string) =>
    !ocupado && guardar({ kind: "review", id, status: estado }, `La reseña de ${name} ${texto}`, { kind: "review", id, status });

  return (
    <Papel>
      <h3 className={styles.nombre}>{name}</h3>
      <p>{cuantos(rating, "estrella", "estrellas")}{favoriteDish && `, su favorito: ${favoriteDish}`}</p>
      <blockquote className={styles.texto}>{text}</blockquote>
      {aiNote && <p className={styles.suave}>Lo que opina el asistente: {aiNote}</p>}
      <div className={styles.pie}>
        {status !== "publicada" && <Boton aria-disabled={ocupado} onClick={() => pasar("publicada", "ya se ve en la página")}>Publicar</Boton>}
        {status !== "rechazada" && <Boton tono="contorno" aria-disabled={ocupado} onClick={() => pasar("rechazada", "ya no se ve")}>Ocultar</Boton>}
        <Sello {...SELLO_RESENA[status]} />
      </div>
    </Papel>
  );
}

// ---------- Carta ----------

type Platillo = Awaited<ReturnType<typeof getAdminMenu>>["categories"][number]["items"][number];

function Carta({ guardar, guardando }: { guardar: Guardar; guardando: Guardando }) {
  const { data, isError } = useQuery({ queryKey: ["admin-menu"], queryFn: () => getAdminMenu() });
  const [buscado, setBuscado] = useState("");
  if (!data) return <p className={styles.letrero}>{isError ? "No se pudo leer la carta. Revisa el internet." : "Cargando la carta…"}</p>;

  const palabra = buscado.trim().toLowerCase();
  const encontradas = data.categories
    .map((c) => ({ ...c, items: c.items.filter((p) => `${c.name} ${p.name}`.toLowerCase().includes(palabra)) }))
    .filter((c) => c.items.length > 0);

  return (
    <div className={styles.carta}>
      <p className={styles.ojo}>
        Esta es la copia de la carta que vive en Floot. Los precios que ve la gente se cambian en <a href={PANEL_DE_LA_PAGINA}>el panel de la página</a>.
      </p>
      <label className={styles.buscador}>
        Buscar un platillo
        <input type="search" className={styles.campo} value={buscado} onChange={(e) => setBuscado(e.target.value)} />
      </label>
      {encontradas.length === 0 && <p className={styles.letrero}>No hay ningún platillo con ese nombre.</p>}
      {encontradas.map((c) => (
        <Papel key={c.id}>
          <h3 className={styles.nombre}>{c.name}</h3>
          {c.sizeLabels && c.sizeLabels.length > 1 && <p className={styles.suave}>Los precios van en este orden: {c.sizeLabels.join(" / ")}</p>}
          <ul className={styles.platillos}>
            {c.items.map((p) => <FilaPlatillo key={p.id} platillo={p} guardar={guardar} ocupado={guardando("menuItem", p.id)} />)}
          </ul>
        </Papel>
      ))}
    </div>
  );
}

function FilaPlatillo({ platillo, guardar, ocupado }: { platillo: Platillo; guardar: Guardar; ocupado: boolean }) {
  const { id, name, prices, isAvailable, isFeatured } = platillo;
  const actual = prices.join(" / ");
  const [escrito, setEscrito] = useState<string | null>(null); // null: no se ha tocado
  const nuevos = (escrito ?? actual).split("/").map((n) => Number(n.replace("$", "").trim() || NaN));
  const valido = nuevos.length === prices.length && nuevos.every((n) => Number.isInteger(n) && n >= 0 && n <= 20_000);

  const cambiarPrecio = (evento: FormEvent) => {
    evento.preventDefault();
    if (!valido || ocupado) return;
    guardar({ kind: "menuItem", id, prices: nuevos }, `${name}: ${nuevos.map(pesos).join(" / ")}`, { kind: "menuItem", id, prices });
    setEscrito(null);
  };

  return (
    <li className={styles.platillo} data-agotado={!isAvailable}>
      <span className={styles.que}>{name}</span>
      <form onSubmit={cambiarPrecio}>
        <input className={styles.campo} aria-label={`Precio de ${name}`} aria-invalid={!valido} value={escrito ?? actual} onChange={(e) => setEscrito(e.target.value)} />
        {escrito !== null && escrito !== actual && <Boton type="submit" aria-disabled={!valido || ocupado}>Guardar</Boton>}
      </form>
      <label>
        <input type="checkbox" checked={isAvailable} onChange={() => guardar({ kind: "menuItem", id, isAvailable: !isAvailable }, `${name}: ${isAvailable ? "agotado" : "disponible"}`)} />
        Disponible
      </label>
      <label>
        <input type="checkbox" checked={isFeatured} onChange={() => guardar({ kind: "menuItem", id, isFeatured: !isFeatured }, `${name}: ${isFeatured ? "ya no es" : "ya es"} favorito`)} />
        Favorito
      </label>
    </li>
  );
}

// ---------- Números ----------

function Numeros() {
  const { data, isError } = useQuery({ queryKey: ["admin-stats"], queryFn: () => getAdminData("stats") });
  if (!data) return <p className={styles.letrero}>{isError ? "No se pudieron sacar las cuentas. Revisa el internet." : "Sacando cuentas…"}</p>;

  const { days, topDishes, totals } = data.stats;
  return (
    <>
      <p className={styles.resumen}>
        En los últimos 14 días hubo <strong>{cuantos(totals.pedidos, "pedido", "pedidos")}</strong> por <strong>{pesos(totals.ventas)}</strong>, contando los de las mesas.
      </p>
      <div className={styles.cuentas}>
        <Papel>
          <Barras titulo="Lo vendido cada día" columnas={["Día", "Ventas"]} ancho="4.5rem" filas={days.map((d) => ({ nombre: d.day, valor: d.ventas, texto: pesos(d.ventas) }))} />
        </Papel>
        <Papel>
          {topDishes.length > 0 ? (
            <Barras titulo="Lo que más piden" columnas={["Platillo", "Cuántos"]} ancho="10rem" filas={topDishes.map((d) => ({ nombre: <NombreCompleto de={d.name} />, valor: d.qty, texto: String(d.qty) }))} />
          ) : (
            <p>Aquí va a salir lo que más piden, cuando haya pedidos.</p>
          )}
        </Papel>
      </div>
    </>
  );
}

/** Como en la comanda: la sección y, en negritas, el platillo. */
function NombreCompleto({ de }: { de: string }) {
  const [categoria, platillo] = enPartes(de);
  return <>{categoria} <strong>{platillo}</strong></>;
}
