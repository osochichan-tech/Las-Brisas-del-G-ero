import { pesos } from "../helpers/comanda";
import { haceCuanto, type Llamada } from "../helpers/tablero";
import { Boton } from "./Boton";
import { Pintura } from "./Pintura";
import styles from "./FranjaLlamada.module.css";

type Props = {
  llamada: Llamada;
  total: number; // lo que lleva la mesa
  ahora: number;
  alAtender: () => void;
  alVerCuenta: () => void;
  className?: string;
};

/** Una mesa que llama: no hay nada que leer, solo a dónde ir. */
export function FranjaLlamada({ llamada: { mesa, motivo, desde }, total, ahora, alAtender, alVerCuenta, className = "" }: Props) {
  const cuenta = motivo === "cuenta";
  return (
    <article className={`${styles.franja} ${className}`}>
      <Pintura de={cuenta ? "cuenta" : "timbre"} className={styles.pintura} />
      <div className={styles.texto}>
        <h3>Mesa {mesa} {cuenta ? "pide la cuenta" : "te llama"}</h3>
        <p>{cuenta && total > 0 && <strong>{pesos(total)}, </strong>}{haceCuanto(desde, ahora)}</p>
      </div>
      <div className={styles.botones}>
        {cuenta && <Boton tono="contorno" onClick={alVerCuenta}>Ver cuenta</Boton>}
        <Boton tono="tinta" onClick={alAtender}>Ya voy</Boton>
      </div>
    </article>
  );
}
