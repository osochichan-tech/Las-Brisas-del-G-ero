import type { ReactNode } from "react";
import styles from "./Barras.module.css";

type Props = {
  titulo: string;
  columnas: [nombre: string, valor: string]; // solo las oye el lector de pantalla
  ancho: string; // lo que ocupan los nombres
  filas: { nombre: ReactNode; valor: number; texto: string }[];
  className?: string;
};

/** Una tabla con barras: se compara de un vistazo y también se lee el número exacto. */
export function Barras({ titulo, columnas, ancho, filas, className = "" }: Props) {
  const mayor = Math.max(1, ...filas.map((f) => f.valor));
  return (
    <table className={`${styles.tabla} ${className}`}>
      <caption>{titulo}</caption>
      <colgroup><col style={{ width: ancho }} /><col /></colgroup>
      <thead className="oculto">
        <tr>{columnas.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
      </thead>
      <tbody>
        {filas.map(({ nombre, valor, texto }, i) => (
          <tr key={i}>
            <th scope="row">{nombre}</th>
            <td>
              <div className={styles.valor}>
                <span className={styles.barra}><span style={{ width: `${(valor / mayor) * 100}%` }} /></span>
                {texto}
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
