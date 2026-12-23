import { Navigate } from "react-router";
import { useAuth } from "../helpers/useAuth";
import { OAuthButtonGroup } from "../components/OAuthButtonGroup";
import styles from "./login.module.css";

const LOGO = "/_cdn/static/3fe4e4aa-74ed-4bf9-b8cc-5fe3d3efda33-logo.png";

export default function LoginPage() {
  const { authState } = useAuth();
  if (authState.type === "authenticated") return <Navigate to="/admin" replace />;

  return (
    <div className={styles.page}>
      <title>Entrar · Las Brisas del Güero</title>
      <meta name="robots" content="noindex" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,800&family=Inter:wght@400;600;700&display=swap" />
      <div className={styles.glow} aria-hidden="true" />
      <main className={styles.card}>
        <img src={LOGO} alt="Las Brisas del Güero" className={styles.logo} />
        <h1>Panel del restaurante</h1>
        <p>Solo para el dueño. Entra con tu cuenta de Google para ver pedidos, reservaciones y reseñas, y cambiar la carta.</p>
        <OAuthButtonGroup className={styles.buttons} disabled={authState.type === "loading"} />
        <a href="/" className={styles.back}>← Volver a la página</a>
      </main>
    </div>
  );
}

