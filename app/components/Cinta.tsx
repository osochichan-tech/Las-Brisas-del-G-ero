import type { ComponentProps } from "react";
import styles from "./Cinta.module.css";

/** Título en cinta azul, como los de la carta impresa. */
export function Cinta({ className = "", ...resto }: ComponentProps<"h2">) {
  return <h2 className={`${styles.cinta} ${className}`} {...resto} />;
}
