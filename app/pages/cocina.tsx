// =============================================================================
// /cocina — Las comandas confirmadas, colgadas del riel. La más vieja, primero.
// =============================================================================
import { AnimatePresence, motion } from "motion/react";
import { BarraAviso } from "../components/BarraAviso";
import { BarraRestaurante } from "../components/BarraRestaurante";
import { Boton } from "../components/Boton";
import { Comanda } from "../components/Comanda";
import { Local } from "../components/Local";
import { EnSucursal } from "../components/Restaurante";
import { SUCURSALES, type Sucursal } from "../helpers/comanda";
import { enCocina, enPalabras, minutosDesde, type Comanda as Datos } from "../helpers/tablero";
import { useAhora } from "../helpers/useAhora";
import { useAviso } from "../helpers/useAviso";
import { useMesas } from "../helpers/useMesas";
import { usePantallaEncendida } from "../helpers/usePantallaEncendida";
import { useTimbre } from "../helpers/useTimbre";
import styles from "./cocina.module.css";

// A los cuántos minutos se marca una comanda. En la cocina tardan de 15 a 25.
const APURARSE = 15;
const VA_TARDE = 25;

export default function CocinaPage() {
  return (
    <EnSucursal>
      {(sucursal, cambiarSucursal) => <Cocina sucursal={sucursal} cambiarSucursal={cambiarSucursal} />}
    </EnSucursal>
  );
}

function Cocina({ sucursal, cambiarSucursal }: { sucursal: Sucursal; cambiarSucursal: () => void }) {
  const { aviso, avisar, quitar } = useAviso();
  const { tablero, desfase, fallo, reintentar, hacer } = useMesas(sucursal, (accion) =>
    avisar({ texto: "No se guardó. Revisa el internet.", boton: "Reintentar", alTocar: () => hacer(accion) }),
  );
  const ahora = useAhora(desfase);
  usePantallaEncendida();

  const comandas = tablero && enCocina(tablero);
  // Con las cantidades en la clave también suena si el mesero corrige una que ya estaba colgada
  const timbre = useTimbre(comandas?.map((c) => `nueva-${c.id}-${c.lineas.map((l) => l.qty)}`), { insistir: false });

  const yaEsta = ({ id, mesa }: Datos) => {
    hacer({ tipo: "estado", id, estado: "listo", de: "preparando" });
    avisar({
      texto: `Mesa ${mesa}: se le avisó al mesero`,
      boton: "Deshacer",
      alTocar: () => hacer({ tipo: "estado", id, estado: "preparando", de: "listo" }),
    });
  };

  return (
    <>
      <title>{`${comandas?.length ? `(${comandas.length}) ` : ""}Cocina de ${SUCURSALES[sucursal]}`}</title>
      <meta name="robots" content="noindex" />
      <BarraRestaurante pantalla="/cocina" sucursal={sucursal} cambiarSucursal={cambiarSucursal} timbre={timbre} />

      <main className={styles.cocina} data-vacia={comandas?.length === 0}>
        {comandas ? (
          <>
            <h2 className="oculto">Comandas, de la más vieja a la más nueva</h2>
            <ul className={styles.riel}>
              <AnimatePresence mode="popLayout" initial={false}>
                {comandas.map((c) => (
                  // Se mueve el papel, no el <li>: cada <li> dibuja su pedazo de riel, y el riel está fijo
                  <li key={c.id}>
                    <motion.div
                      layout="position"
                      className={styles.papel}
                      initial={{ opacity: 0, y: -30, rotate: -5 }}
                      animate={{ opacity: 1, y: 0, rotate: 0 }}
                      exit={{ opacity: 0, y: -20, transition: { duration: 0.15 } }}
                      // El resorte lo deja meciéndose un instante, como papel recién colgado
                      transition={{ type: "spring", duration: 0.7, bounce: 0.45, layout: { duration: 0.24, ease: [0.23, 1, 0.32, 1] } }}
                    >
                      <Comanda titulo={`Mesa ${c.mesa}`} comanda={c} pinturas hora={<Espera minutos={minutosDesde(c.confirmada ?? c.pedida, ahora)} />}>
                        <Boton tono="azul" className={styles.lista} onClick={() => yaEsta(c)}>Ya está</Boton>
                      </Comanda>
                    </motion.div>
                  </li>
                ))}
              </AnimatePresence>
            </ul>
            {comandas.length === 0 && (
              <Local className={styles.descanso}>
                <p className={styles.vacio}>Nada pendiente. Cuando el mesero mande una comanda, se cuelga aquí.</p>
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
      </main>
      <BarraAviso aviso={aviso} quitar={quitar} />
    </>
  );
}

/** Cuánto lleva. No solo cambia de color: también lo dice, para quien no distingue los colores. */
function Espera({ minutos }: { minutos: number }) {
  const nivel = minutos >= VA_TARDE ? "tarde" : minutos >= APURARSE ? "apurarse" : "bien";
  return (
    <strong className={styles.espera} data-nivel={nivel}>
      {minutos < 1 ? "Acaba de llegar" : enPalabras(minutos)}{nivel === "tarde" && ", va tarde"}
    </strong>
  );
}
