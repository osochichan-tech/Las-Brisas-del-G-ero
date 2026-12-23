import type { ComponentProps } from "react";
import styles from "./Papel.module.css";

/** Papel de comanda, con la orilla de abajo cortada a mano. */
export function Papel({ className = "", ...resto }: ComponentProps<"article">) {
  return <article className={`${styles.papel} ${className}`} {...resto} />;
}
