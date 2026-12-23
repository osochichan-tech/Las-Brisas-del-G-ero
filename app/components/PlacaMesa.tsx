import { pesos } from "../helpers/comanda";
import type { Mesa } from "../helpers/tablero";
import styles from "./PlacaMesa.module.css";

/** Una mesa en el plano: libre, está grabada en la madera; ocupada, tiene su papel encima. */
export function PlacaMesa({ mesa: { numero, comandas, total, aviso }, alAbrir, className = "" }: { mesa: Mesa; alAbrir: () => void; className?: string }) {
  const estado = aviso ?? (comandas.length ? "servida" : "libre");
  return (
    <button type="button" className={`${styles.placa} ${className}`} data-aviso={estado} onClick={alAbrir}>
      <span className={styles.numero}><span className={styles.oculto}>Mesa </span>{numero}</span>
      <span className={styles.aviso}>{estado}</span>
      {total > 0 && <span className={styles.total}>{pesos(total)}</span>}
    </button>
  );
}
