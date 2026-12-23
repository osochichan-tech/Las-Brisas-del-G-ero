import type { ReactNode } from "react";
import styles from "./Sello.module.css";

// pendiente: falta que alguien haga algo · azul: va en camino · lleno: ya está · gastado: ya pasó
export type TonoSello = "pendiente" | "azul" | "lleno" | "gastado";

/** Un sello de tinta, un poco chueco. */
export function Sello({ tono, children, className = "" }: { tono: TonoSello; children: ReactNode; className?: string }) {
  return <p className={`${styles.sello} ${styles[tono]} ${className}`}>{children}</p>;
}
