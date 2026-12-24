import type { CSSProperties } from "react";
import { PINTURAS, type NombrePintura } from "../helpers/pinturas";
import styles from "./Pintura.module.css";

/** Una de las pinturas de la carta, en chico. Es adorno: el lector de pantalla se la salta. */
export function Pintura({ de, className = "" }: { de: NombrePintura; className?: string }) {
  const lugar = PINTURAS.indexOf(de);
  const casilla = { "--columna": lugar % 6, "--renglon": Math.floor(lugar / 6) } as CSSProperties;
  return <span aria-hidden="true" className={`${styles.pintura} ${className}`} style={casilla} />;
}
