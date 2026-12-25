import { AnimatePresence, motion } from "motion/react";
import { conDeshacer } from "../helpers/conDeshacer";
import { lasDe, lugar } from "../helpers/estaciones";
import { clave, haceCuanto, type Accion, type Mesa, type Pendiente } from "../helpers/tablero";
import type { Aviso } from "../helpers/useAviso";
import { Boton } from "./Boton";
import { Cinta } from "./Cinta";
import { Comanda } from "./Comanda";
import { ComandaEditable } from "./ComandaEditable";
import { Cuenta } from "./Cuenta";
import { FranjaLlamada } from "./FranjaLlamada";
import { Vacio } from "./Vacio";
import styles from "./PorAtender.module.css";

type Props = {
  pendientes: Pendiente[];
  mesas: Mesa[];
  ahora: number;
  hacer: (accion: Accion) => void;
  avisar: (aviso: Aviso) => void;
  alCobrar: (mesa: number) => void;
  cuentaCompleta?: boolean; // en la barra sale con todo lo que pidieron; en la mano, nada más cuánto es
  className?: string;
};

/** Lo que hay que hacer ahora, con lo más urgente arriba. Es la misma lista en Mesas y en Barra. */
export function PorAtender({ pendientes, mesas, ahora, hacer, avisar, alCobrar, cuentaCompleta, className = "" }: Props) {
  const { confirmar, cancelar, entregar } = conDeshacer(hacer, avisar);

  const dibujar = (p: Pendiente) => {
    switch (p.tipo) {
      case "llamada": {
        const mesa = mesas.find((m) => m.numero === p.de.mesa);
        const botones = { alAtender: () => hacer({ tipo: "atender", id: p.de.id }), alCobrar: () => alCobrar(p.de.mesa) };
        return cuentaCompleta && p.de.motivo === "cuenta" && mesa?.falta ? (
          <Cuenta mesa={mesa} ahora={ahora} {...botones} />
        ) : (
          <FranjaLlamada llamada={p.de} falta={mesa?.falta ?? 0} ahora={ahora} {...botones} />
        );
      }
      case "nueva":
        return (
          <ComandaEditable comanda={p.de} ahora={ahora} alCorregir={(cantidades) => hacer({ tipo: "corregir", id: p.de.id, cantidades })} alCancelar={() => cancelar(p.de)}>
            <Boton className={styles.principal} onClick={() => confirmar(p.de)}>Mandar a {lugar(lasDe(p.de.lineas))}</Boton>
          </ComandaEditable>
        );
      case "lista":
      case "preparar":
        return (
          <Comanda
            titulo={`Mesa ${p.de.mesa}`}
            comanda={p.de}
            pinturas={p.tipo === "preparar"}
            hora={
              <span className={styles.donde}>
                <strong>{p.tipo === "lista" ? `Recógela en la ${p.parte.estacion}` : "Prepárala en la barra"}</strong>{" "}
                <span>{haceCuanto(p.parte.lista ?? p.de.confirmada ?? p.de.pedida, ahora)}</span>
              </span>
            }
          >
            <Boton tono="azul" className={styles.principal} onClick={() => entregar(p.de, p.parte)}>Ya la entregué</Boton>
          </Comanda>
        );
    }
  };

  return (
    <section className={`${styles.atender} ${className}`} aria-labelledby="atender">
      <Cinta id="atender" className={styles.cinta}>Por atender</Cinta>
      {pendientes.length === 0 && <Vacio>Todo atendido. Aquí sale lo que pidan las mesas y quien te llame.</Vacio>}
      <ul className={styles.cola}>
        {/* popLayout: lo que se va deja de ocupar lugar en ese momento, y lo demás se acomoda sin esperarlo */}
        <AnimatePresence mode="popLayout" initial={false}>
          {pendientes.map((pendiente) => (
            <motion.li
              key={clave(pendiente)}
              layout="position"
              data-tipo={pendiente.tipo}
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
              transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
            >
              {dibujar(pendiente)}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}
