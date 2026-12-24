import type { ComponentProps } from "react";
import styles from "./Cinta.module.css";

/** Título en cinta azul, como los de la carta impresa: con una cola delgada que llega hasta la orilla. */
export function Cinta({ className = "", children, ...resto }: ComponentProps<"h2">) {
  return <h2 className={`${styles.cinta} ${className}`} {...resto}><span>{children}</span></h2>;
}
