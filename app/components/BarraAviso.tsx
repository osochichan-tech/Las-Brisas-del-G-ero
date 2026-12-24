import { AnimatePresence, motion } from "motion/react";
import type { Aviso } from "../helpers/useAviso";
import styles from "./BarraAviso.module.css";

/** El mensaje de abajo, con un solo botón ("Deshacer"). role="status": el lector de pantalla lo lee sin interrumpir. */
export function BarraAviso({ aviso, quitar, className = "" }: { aviso: (Aviso & { id: number }) | null; quitar: () => void; className?: string }) {
  return (
    <div className={`${styles.lugar} ${className}`} role="status">
      <AnimatePresence mode="popLayout" initial={false}>
        {aviso && (
          <motion.div
            key={aviso.id}
            className={styles.barra}
            initial={{ opacity: 0, y: "60%" }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: [0.23, 1, 0.32, 1] } }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
          >
            <p>{aviso.texto}</p>
            {aviso.boton && (
              <button
                type="button"
                onClick={() => {
                  aviso.alTocar?.();
                  quitar();
                }}
              >
                {aviso.boton}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
