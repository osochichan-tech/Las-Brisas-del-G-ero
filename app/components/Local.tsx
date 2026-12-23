import type { ReactNode } from "react";
import styles from "./Local.module.css";

/** La pared azul de Cubitos con su guirnalda de focos, la lámpara de palma y la barra de madera. */
export function Local({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`${styles.local} ${className}`}>
      <div className={styles.contenido}>{children}</div>
      <div className={styles.barra} />
    </div>
  );
}
