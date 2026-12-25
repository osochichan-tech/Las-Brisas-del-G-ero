import { AnimatePresence, motion } from "motion/react";
import { pesos } from "../helpers/comanda";
import { loServido, type NombrePintura } from "../helpers/pinturas";
import type { Mesa } from "../helpers/tablero";
import { Pintura } from "./Pintura";
import styles from "./MesaPintada.module.css";

/** Una mesa del salón, vista desde arriba. El dibujo dice lo mismo que el letrero: las sillas salen si hay
 *  gente, los cubiertos son que esperan y los platillos aparecen cuando ya se los llevaste. */
export function MesaPintada({ mesa: { numero, comandas, falta, aviso }, alAbrir, className = "" }: { mesa: Mesa; alAbrir: () => void; className?: string }) {
  const estado = aviso ?? (comandas.length ? "servida" : "libre");
  const servido = loServido(comandas);
  const encima: NombrePintura[] = servido.length || !comandas.length ? servido : ["cubiertos"];
  const llama = aviso === "te llama" ? "timbre" : aviso === "pide la cuenta" || aviso === "ya pagó" ? "cuenta" : null;

  return (
    <button type="button" className={`${styles.mesa} ${className}`} data-aviso={estado} onClick={alAbrir}>
      <span className={styles.dibujo} aria-hidden="true">
        <span className={styles.sillas}><span /><span /><span /><span /></span>
        <span className={styles.tabla} />
        <span className={styles.encima}>
          <span className={styles.numero}>{numero}</span>
          {/* initial={false}: al abrir la pantalla todo ya está puesto; solo se anima lo que va llegando */}
          <AnimatePresence initial={false}>
            {encima.map((pintura, lugar) => (
              <motion.span key={pintura} className={styles.cosa} data-lugar={`${lugar + 1} de ${encima.length}`} {...poner}>
                <Pintura de={pintura} />
              </motion.span>
            ))}
          </AnimatePresence>
        </span>
        <AnimatePresence initial={false}>
          {llama && <motion.span key={llama} className={styles.llama} {...poner}><Pintura de={llama} /></motion.span>}
        </AnimatePresence>
      </span>
      <span className={styles.letrero}>
        <span className="oculto">Mesa {numero}, </span>
        <span className={styles.estado}>{estado}</span>
        {falta > 0 && <span className={styles.total}> {pesos(falta)}</span>}
      </span>
    </button>
  );
}

// Como poner un plato en la mesa: llega de poquito más arriba, no de la nada
const poner = {
  initial: { opacity: 0, scale: 1.12 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, transition: { duration: 0.12 } },
  transition: { duration: 0.24, ease: [0.23, 1, 0.32, 1] },
} as const;
