import { Link, Navigate, useLocation } from "react-router";
import { Centro } from "../components/Centro";
import { OAuthButtonGroup } from "../components/OAuthButtonGroup";
import { useAuth } from "../helpers/useAuth";
import styles from "./login.module.css";

export default function LoginPage() {
  const { authState } = useAuth();
  const { state } = useLocation();
  // La pantalla que habías pedido antes de que te mandara a entrar (ver ProtectedRoute)
  if (authState.type === "authenticated") return <Navigate to={state?.volver ?? "/admin"} replace />;

  return (
    <Centro titulo="Panel del restaurante">
      <title>Entrar | Las Brisas del Güero</title>
      <meta name="robots" content="noindex" />
      <p>El dueño entra aquí con su cuenta de Google.</p>
      <OAuthButtonGroup className={styles.botones} disabled={authState.type === "loading"} />
      <p>La cocina, la barra y los meseros no necesitan cuenta.</p>
      <div className={styles.enlaces}>
        <Link to="/vincular">Vincular este aparato</Link>
        <a href="/">Volver a la página</a>
      </div>
    </Centro>
  );
}
