import type { ReactNode } from "react";
import { Local } from "./Local";
import { Logo } from "./Logo";
import styles from "./Centro.module.css";

/** Una pantalla con un solo mensaje, en la pared del local: entrar, escoger sucursal, no tienes permiso. */
export function Centro({ titulo, children, className = "" }: { titulo: string; children?: ReactNode; className?: string }) {
  return (
    <Local className={`restaurante ${styles.pantalla} ${className}`}>
      <main className={styles.centro}>
        <Logo className={styles.logo} />
        <h1 className={styles.titulo}>{titulo}</h1>
        {children}
      </main>
    </Local>
  );
}
