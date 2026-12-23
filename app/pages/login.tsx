import { Navigate, useLocation } from "react-router";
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
      <p>Solo para el dueño. Entra con tu cuenta de Google para ver las mesas, la cocina, la barra, los pedidos y las reservaciones.</p>
      <OAuthButtonGroup className={styles.botones} disabled={authState.type === "loading"} />
      <a href="/" className={styles.pagina}>Volver a la página</a>
    </Centro>
  );
}
