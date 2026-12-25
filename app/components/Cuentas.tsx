import { AnimatePresence, motion } from "motion/react";
import { METODOS, sumar } from "../helpers/cobro";
import { pesos } from "../helpers/comanda";
import { haceCuanto, porCobrar, sePuedeDeshacer, type Accion, type Cobrada, type Mesa } from "../helpers/tablero";
import type { Aviso } from "../helpers/useAviso";
import { Boton } from "./Boton";
import { Cinta } from "./Cinta";
import { Cuenta } from "./Cuenta";
import styles from "./Cuentas.module.css";

type Props = {
  mesas: Mesa[];
  cobradas: Cobrada[];
  ahora: number;
  hacer: (accion: Accion) => void;
  avisar: (aviso: Aviso) => void;
  alCobrar: (mesa: number) => void;
  className?: string;
};

/** Las cuentas abiertas y las que se acaban de cobrar. La que apenas piden sale en PorAtender; con "Ya voy" pasa a
 *  esperar aquí. También se puede cobrar a quien se acerca a la barra sin haberla pedido. */
export function Cuentas({ mesas, cobradas, ahora, hacer, avisar, alCobrar, className = "" }: Props) {
  const { pedidas, otras } = porCobrar(mesas);
  if (!pedidas.length && !otras.length && !cobradas.length) return null;

  // Se quita el último pago anotado a mano, y con eso la cuenta se vuelve a abrir
  const deshacer = ({ mesa, pagos }: Cobrada) => {
    const ultimo = pagos.findLast((p) => p.metodo !== "enlinea");
    if (!ultimo) return;
    hacer({ tipo: "quitarPago", id: ultimo.id });
    avisar({ texto: `La cuenta de la mesa ${mesa} está abierta otra vez` });
  };

  return (
    <section className={`${styles.cuentas} ${className}`} aria-labelledby="cuentas">
      <Cinta id="cuentas">Cuentas</Cinta>

      <ul className={styles.papeles}>
        <AnimatePresence mode="popLayout" initial={false}>
          {pedidas.map((mesa) => (
            <motion.li
              key={mesa.numero}
              layout="position"
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
              transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
            >
              <Cuenta mesa={mesa} ahora={ahora} alCobrar={() => alCobrar(mesa.numero)} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {otras.length > 0 && (
        <div>
          <h3 className={styles.titulo}>Todavía no la piden</h3>
          <ul className={styles.lista}>
            {otras.map(({ numero, falta }) => (
              <li key={numero}>
                <span>Mesa {numero}</span> <strong>{pesos(falta)}</strong>
                <Boton tono="contorno" aria-label={`Cobrar la mesa ${numero}`} onClick={() => alCobrar(numero)}>Cobrar</Boton>
              </li>
            ))}
          </ul>
        </div>
      )}

      {cobradas.length > 0 && (
        <div>
          <h3 className={styles.titulo}>Ya pagaron</h3>
          <ul className={`${styles.lista} ${styles.cobradas}`}>
            {cobradas.map((cobrada) => (
              <li key={cobrada.pagos[0].id}>
                <span>Mesa {cobrada.mesa}</span> <strong>{pesos(sumar(cobrada.pagos))}</strong>
                {sePuedeDeshacer(cobrada, mesas, ahora) && (
                  <Boton tono="texto" aria-label={`Deshacer el pago de ${pesos(sumar(cobrada.pagos))} de la mesa ${cobrada.mesa}`} onClick={() => deshacer(cobrada)}>Deshacer</Boton>
                )}
                <small>{[...new Set(cobrada.pagos.map((p) => METODOS[p.metodo]))].join(" y ")}, {haceCuanto(cobrada.hora, ahora)}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
