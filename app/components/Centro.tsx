import type { ReactNode } from "react";
import { Logo } from "./Logo";
import styles from "./Centro.module.css";

/** Una pantalla con un solo mensaje al centro: entrar, escoger sucursal, no tienes permiso. */
export function Centro({ titulo, children, className = "" }: { titulo: string; children?: ReactNode; className?: string }) {
  return (
    <main className={`restaurante tablas ${styles.centro} ${className}`}>
      <Logo className={styles.logo} />
      <h1 className={styles.titulo}>{titulo}</h1>
      {children}
    </main>
  );
}
