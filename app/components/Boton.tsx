import type { ComponentProps } from "react";
import styles from "./Boton.module.css";

// rojo: mandar a la cocina, cobrar · azul: ya está listo · tinta: sobre la franja mostaza
// papel: entrar con Google · contorno: lo secundario · texto: lo que casi nunca se usa
type Tono = "rojo" | "azul" | "tinta" | "papel" | "contorno" | "texto";

export function Boton({ tono = "rojo", className = "", ...resto }: ComponentProps<"button"> & { tono?: Tono }) {
  return <button type="button" className={`${styles.boton} ${styles[tono]} ${className}`} {...resto} />;
}

/** Un enlace que se ve como botón. */
export function BotonEnlace({ tono = "rojo", className = "", ...resto }: ComponentProps<"a"> & { tono?: Tono }) {
  return <a className={`${styles.boton} ${styles[tono]} ${className}`} {...resto} />;
}
