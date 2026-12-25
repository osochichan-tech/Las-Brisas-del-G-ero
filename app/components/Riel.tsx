import { AnimatePresence, motion } from "motion/react";
import type { Estacion } from "../helpers/estaciones";
import { enPalabras, minutosDesde, type Tarea } from "../helpers/tablero";
import { Boton } from "./Boton";
import { Comanda } from "./Comanda";
import { Local } from "./Local";
import styles from "./Riel.module.css";

type Props = {
  estacion: Estacion;
  tareas: Tarea[] | undefined; // undefined: todavía se están leyendo
  fallo: boolean;
  reintentar: () => void;
  ahora: number;
  vacio: string; // qué es lo que va a salir aquí
  boton: string;
  alTocar: (tarea: Tarea) => void;
  className?: string;
};

/** Las comandas colgadas, de la más vieja a la más nueva: del riel de acero en la cocina, de la cubierta en la barra. */
export function Riel({ estacion, tareas, fallo, reintentar, ahora, vacio, boton, alTocar, className = "" }: Props) {
  return (
    <section className={`${styles.pared} ${className}`} data-estacion={estacion} data-vacia={tareas && tareas.length === 0} aria-labelledby="comandas">
      <h2 id="comandas" className="oculto">Comandas, de la más vieja a la más nueva</h2>
      {tareas ? (
        <>
          <ul className={styles.riel}>
            <AnimatePresence mode="popLayout" initial={false}>
              {tareas.map((tarea) => (
                // Se mueve el papel, no el <li>: cada <li> dibuja su pedazo de riel, y el riel está fijo
                <li key={tarea.de.id}>
                  <motion.div
                    layout="position"
                    className={styles.papel}
                    initial={{ opacity: 0, y: -30, rotate: -5 }}
                    animate={{ opacity: 1, y: 0, rotate: 0 }}
                    exit={{ opacity: 0, y: -20, transition: { duration: 0.15 } }}
                    // El resorte lo deja meciéndose un instante, como papel recién colgado
                    transition={{ type: "spring", duration: 0.7, bounce: 0.45, layout: { duration: 0.24, ease: [0.23, 1, 0.32, 1] } }}
                  >
                    <Comanda titulo={`Mesa ${tarea.de.mesa}`} comanda={tarea.de} pinturas hora={<Espera minutos={minutosDesde(tarea.de.confirmada ?? tarea.de.pedida, ahora)} />}>
                      <Boton tono="azul" className={styles.lista} onClick={() => alTocar(tarea)}>{boton}</Boton>
                    </Comanda>
                  </motion.div>
                </li>
              ))}
            </AnimatePresence>
          </ul>
          {tareas.length === 0 && (
            <Local className={styles.descanso}>
              <p className={styles.vacio}>{vacio}</p>
            </Local>
          )}
        </>
      ) : fallo ? (
        <div className={styles.vacio}>
          <p>No se pudieron leer las comandas. Revisa el internet.</p>
          <Boton onClick={reintentar}>Intentar de nuevo</Boton>
        </div>
      ) : (
        <p className={styles.vacio}>Cargando las comandas…</p>
      )}
    </section>
  );
}

/** Cuánto lleva esperando. No dice si va tarde: eso depende de lo que haya antes en la fila, y quien lo sabe es quien cocina. */
const Espera = ({ minutos }: { minutos: number }) => (
  <strong className={styles.espera}>{minutos < 1 ? "Acaba de llegar" : enPalabras(minutos)}</strong>
);
