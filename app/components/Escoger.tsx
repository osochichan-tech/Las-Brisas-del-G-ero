import { useId } from "react";
import styles from "./Escoger.module.css";

type Props<T> = {
  titulo: string;
  opciones: { valor: T; texto: string }[];
  valor: T;
  alEscoger: (valor: T) => void;
  className?: string;
};

/** Pocas opciones, todas a la vista: un toque y ya. Por dentro son <input type="radio">, así que
 *  también sirven con el teclado (las flechas) y con el lector de pantalla, sin programar nada. */
export function Escoger<T extends string | number>({ titulo, opciones, valor, alEscoger, className = "" }: Props<T>) {
  const grupo = useId();
  return (
    <fieldset className={`${styles.grupo} ${className}`}>
      <legend>{titulo}</legend>
      <div className={styles.opciones}>
        {opciones.map((opcion) => (
          <label key={opcion.valor}>
            <input type="radio" name={grupo} checked={opcion.valor === valor} onChange={() => alEscoger(opcion.valor)} />
            {opcion.texto}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
