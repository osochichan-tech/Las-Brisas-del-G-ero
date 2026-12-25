import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { pantallasDe, type Pantalla } from "../helpers/puestos";
import { useAuth } from "../helpers/useAuth";
import { useQuien } from "../helpers/useQuien";
import { useSesionViva } from "../helpers/useSesionViva";
import type { User } from "../helpers/User";
import { Boton } from "./Boton";
import { Centro } from "./Centro";
import styles from "./ProtectedRoute.module.css";

/** Solo deja ver lo de adentro a quien tenga uno de esos roles. No lo uses en un pageLayout.
 *  Es por comodidad, no por seguridad: lo que de verdad protege los datos es requireAdmin, en el servidor. */
const soloPara = (roles: User["role"][]) =>
  function RutaProtegida({ children }: { children: ReactNode }) {
    const { authState, logout } = useAuth();
    const { pathname } = useLocation();
    useSesionViva(authState.type === "authenticated");

    if (authState.type === "loading") return <Centro titulo="Entrando…" className={styles.entrando} />;

    // "volver": después de entrar te regresa a la pantalla que habías pedido (ver login)
    if (authState.type === "unauthenticated") return <Navigate to="/login" replace state={{ volver: pathname }} />;

    if (!roles.includes(authState.user.role)) {
      return (
        <Centro titulo="Esta cuenta no tiene permiso">
          <p>Entraste como {authState.user.email}. Si tienes otra cuenta, sal y entra con esa.</p>
          <Boton onClick={logout}>Salir</Boton>
        </Centro>
      );
    }

    return children;
  };

// Las rutas protegidas se crean aquí y se importan en cada página
export const AdminRoute = soloPara(["admin"]);
export const UserRoute = soloPara(["user", "admin"]);

/** Las pantallas del restaurante: entra el dueño con su cuenta, o un aparato vinculado a las que le tocan. */
export function PersonalRoute({ children }: { children: ReactNode }) {
  const quien = useQuien();
  const { authState } = useAuth();
  const { pathname } = useLocation();

  if (quien === undefined) return <Centro titulo="Entrando…" className={styles.entrando} />;
  if (quien === null || quien === "dueño") return <AdminRoute>{children}</AdminRoute>;

  const suyas = pantallasDe(quien);
  if (suyas.includes(pathname as Pantalla)) return children;
  // Esta pantalla no le toca al aparato. Pero tal vez aquí también está abierta la cuenta del dueño: hay que esperar a saberlo
  if (authState.type === "loading") return <Centro titulo="Entrando…" className={styles.entrando} />;
  return <Navigate to={suyas[0]} replace />;
}
