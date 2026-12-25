import { queLlevar } from "../helpers/cobro";
import { pesos } from "../helpers/comanda";
import { haceCuanto, type Llamada } from "../helpers/tablero";
import { Boton } from "./Boton";
import { Pintura } from "./Pintura";
import styles from "./FranjaLlamada.module.css";

type Props = {
  llamada: Llamada;
  falta: number; // lo que debe la mesa
  ahora: number;
  alAtender: () => void;
  alCobrar: () => void;
  className?: string;
};

const DICE = { mesero: "te llama", cuenta: "pide la cuenta", pagada: "ya pagó" };

/** Una mesa que llama: no hay nada que leer, solo a dónde ir y qué llevar. */
export function FranjaLlamada({ llamada, falta, ahora, alAtender, alCobrar, className = "" }: Props) {
  const { mesa, motivo, con } = llamada;
  const debe = motivo === "cuenta" && falta > 0;
  const lleva = debe && queLlevar(llamada, falta);
  const cuanto = motivo === "pagada" ? `${pesos(con ?? 0)} desde su celular` : debe && pesos(falta);
  return (
    <article className={`${styles.franja} ${className}`}>
      <Pintura de={motivo === "mesero" ? "timbre" : "cuenta"} className={styles.pintura} />
      <div className={styles.texto}>
        <h3>Mesa {mesa} {DICE[motivo]}</h3>
        <p>{cuanto && <strong>{cuanto}, </strong>}{haceCuanto(llamada.desde, ahora)}</p>
      </div>
      {lleva && <p className={styles.lleva}>{lleva}</p>}
      <div className={styles.botones}>
        {debe && <Boton tono="contorno" onClick={alCobrar}>Cobrar</Boton>}
        <Boton tono="tinta" onClick={alAtender}>{motivo === "pagada" ? "Enterado" : "Ya voy"}</Boton>
      </div>
    </article>
  );
}
