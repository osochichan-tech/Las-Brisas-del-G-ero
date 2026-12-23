import type { ReactNode } from "react";
import styles from "./Vacio.module.css";

/** Cuando no hay nada que mostrar: la jaiba de guardia y qué es lo que va a salir aquí. */
export function Vacio({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`${styles.vacio} ${className}`}>{children}</p>;
}
