import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { juntar, METODOS, queLlevar, sumar } from "../helpers/cobro";
import { pesos } from "../helpers/comanda";
import { haceCuanto, porCobrar, sePuedeDeshacer, type Accion, type Cobrada, type Mesa } from "../helpers/tablero";
import type { Aviso } from "../helpers/useAviso";
import { Boton } from "./Boton";
import { Cinta } from "./Cinta";
import { Cobro } from "./Cobro";
import { Comanda } from "./Comanda";
import { Hoja } from "./Hoja";
import styles from "./Cuentas.module.css";

type Props = {
  mesas: Mesa[];
  cobradas: Cobrada[];
  ahora: number;
  hacer: (accion: Accion) => void;
  avisar: (aviso: Aviso) => void;
  className?: string;
};

/** Las cuentas que llegan a la barra, sin papel. También se puede cobrar a quien se acerca sin haberla pedido. */
export function Cuentas({ mesas, cobradas, ahora, hacer, avisar, className = "" }: Props) {
  const { pedidas, otras } = porCobrar(mesas);

  // Al cerrar no se olvida cuál era: así la hoja no se vacía mientras se va
  const [hoja, setHoja] = useState({ abierta: false, numero: 0 });
  const cobrar = (numero: number) => setHoja({ abierta: true, numero });
  const cerrar = () => setHoja((antes) => ({ ...antes, abierta: false }));
  const deCerca = mesas.find((m) => m.numero === hoja.numero);

  // Se quita el último pago anotado a mano, y con eso la cuenta se vuelve a abrir
  const deshacer = ({ mesa, pagos }: Cobrada) => {
    const ultimo = pagos.findLast((p) => p.metodo !== "enlinea");
    if (!ultimo) return;
    hacer({ tipo: "quitarPago", id: ultimo.id });
    avisar({ texto: `La cuenta de la mesa ${mesa} está abierta otra vez` });
  };

  return (
    <section className={`${styles.cuentas} ${className}`} aria-labelledby="cuentas">
      <Cinta id="cuentas" className={styles.cinta}>Cuentas</Cinta>
      {pedidas.length === 0 && <p>Cuando una mesa pida la cuenta, sale aquí.</p>}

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
              <Cuenta mesa={mesa} ahora={ahora} alCobrar={() => cobrar(mesa.numero)} />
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
                <Boton tono="contorno" aria-label={`Cobrar la mesa ${numero}`} onClick={() => cobrar(numero)}>Cobrar</Boton>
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

      <Hoja titulo={`Mesa ${hoja.numero}`} abierta={hoja.abierta} cerrar={cerrar}>
        {deCerca && <Cobro mesa={deCerca} hacer={hacer} avisar={avisar} cerrar={cerrar} />}
      </Hoja>
    </section>
  );
}

function Cuenta({ mesa: { numero, comandas, total, pagos, falta, cuenta }, ahora, alCobrar }: { mesa: Mesa; ahora: number; alCobrar: () => void }) {
  const lleva = cuenta && queLlevar(cuenta, falta);
  return (
    <Comanda
      titulo={`Mesa ${numero}`}
      comanda={{ lineas: juntar(comandas.filter((c) => !c.pagada).flatMap((c) => c.lineas)), total }}
      hora={cuenta ? `La pidió ${haceCuanto(cuenta.desde, ahora)}` : "Pagan entre varios"}
      precios
    >
      {pagos.length > 0 && <p className={styles.dice}>Ya dieron {pesos(sumar(pagos))}, {falta > 0 ? `faltan ${pesos(falta)}` : `sobran ${pesos(-falta)}`}</p>}
      {lleva && <p className={styles.dice}>{lleva}</p>}
      <Boton className={styles.cobrar} onClick={alCobrar}>{falta > 0 ? `Cobrar ${pesos(falta)}` : `Regresarles ${pesos(-falta)}`}</Boton>
    </Comanda>
  );
}
