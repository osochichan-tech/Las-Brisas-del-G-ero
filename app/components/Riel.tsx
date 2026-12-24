import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { SUCURSALES, type Sucursal } from "../helpers/comanda";
import type { Estacion } from "../helpers/estaciones";
import { enPalabras, minutosDesde, porCobrar, porPreparar, resumirMesas, type Comanda as Datos } from "../helpers/tablero";
import { useAhora } from "../helpers/useAhora";
import { useAviso } from "../helpers/useAviso";
import { useMesas } from "../helpers/useMesas";
import { usePantallaEncendida } from "../helpers/usePantallaEncendida";
import { useTimbre } from "../helpers/useTimbre";
import { BarraAviso } from "./BarraAviso";
import { BarraRestaurante } from "./BarraRestaurante";
import { Boton } from "./Boton";
import { Comanda } from "./Comanda";
import { Cuentas } from "./Cuentas";
import { Local } from "./Local";
import { Pestanas } from "./Pestanas";
import styles from "./Riel.module.css";

const NOMBRES = { cocina: "Cocina", barra: "Barra" };

type Props = {
  estacion: Estacion;
  sucursal: Sucursal;
  cambiarSucursal?: () => void;
  titulo: (texto: string) => ReactNode; // Floot solo acepta <title> dentro de pages/
  className?: string;
};

/** La pantalla de la cocina y la de la barra: las comandas confirmadas, colgadas del riel, con nada más
 *  lo que prepara cada quien. La más vieja, primero. A la barra, además, le llegan las cuentas. */
export function Riel({ estacion, sucursal, cambiarSucursal, titulo, className = "" }: Props) {
  const { aviso, avisar, quitar } = useAviso();
  const { tablero, desfase, fallo, reintentar, hacer } = useMesas(sucursal, (accion) =>
    avisar({ texto: "No se guardó. Revisa el internet.", boton: "Reintentar", alTocar: () => hacer(accion) }),
  );
  const ahora = useAhora(desfase);
  usePantallaEncendida();

  const comandas = tablero && porPreparar(tablero, estacion);
  const mesas = tablero && estacion === "barra" ? resumirMesas(tablero) : null; // null: aquí no se cobra
  const cuentas = mesas ? porCobrar(mesas).pedidas : [];
  const timbre = useTimbre(
    comandas && [
      // Con las cantidades en la clave también suena si el mesero corrige una que ya estaba colgada
      ...comandas.map((c) => `nueva-${c.id}-${c.lineas.map((l) => l.qty)}`),
      ...cuentas.flatMap(({ cuenta }) => (cuenta ? `cuenta-${cuenta.mesa}-${cuenta.desde}` : [])),
    ],
    { insistir: false },
  );

  const [vista, setVista] = useState<"preparar" | "cuentas">("preparar"); // solo cuenta en el teléfono

  const yaEsta = ({ id, mesa }: Datos) => {
    hacer({ tipo: "parte", id, estacion, estado: "listo", de: "preparando" });
    avisar({
      texto: `Mesa ${mesa}: se le avisó al mesero`,
      boton: "Deshacer",
      alTocar: () => hacer({ tipo: "parte", id, estacion, estado: "preparando", de: "listo" }),
    });
  };

  const pendientes = (comandas?.length ?? 0) + cuentas.length;
  return (
    <>
      {titulo(`${pendientes ? `(${pendientes}) ` : ""}${NOMBRES[estacion]} de ${SUCURSALES[sucursal]}`)}
      <BarraRestaurante pantalla={`/${estacion}`} sucursal={sucursal} cambiarSucursal={cambiarSucursal} timbre={timbre} />

      <main className={`${styles.pantalla} ${className}`} data-estacion={estacion} data-vista={mesas ? vista : undefined}>
        <section className={styles.pared} data-vacia={comandas?.length === 0} aria-labelledby="comandas">
          <h2 id="comandas" className="oculto">Comandas, de la más vieja a la más nueva</h2>
          {comandas ? (
            <>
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
                  <p className={styles.vacio}>Nada pendiente. Cuando el mesero mande algo para la {estacion}, se cuelga aquí.</p>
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

        {tablero && mesas && (
          <>
            <Cuentas mesas={mesas} cobradas={tablero.cobradas} ahora={ahora} hacer={hacer} avisar={avisar} className={styles.cuentas} />
            <Pestanas
              opciones={[
                { valor: "preparar", texto: "Por preparar", cuantos: comandas?.length },
                { valor: "cuentas", texto: "Cuentas", cuantos: cuentas.length },
              ]}
              valor={vista}
              alEscoger={setVista}
            />
          </>
        )}
      </main>
      <BarraAviso aviso={aviso} quitar={quitar} className={mesas ? styles.aviso : ""} />
    </>
  );
}

/** Cuánto lleva esperando. No dice si va tarde: eso depende de lo que haya antes en la fila, y quien lo sabe es quien cocina. */
const Espera = ({ minutos }: { minutos: number }) => (
  <strong className={styles.espera}>{minutos < 1 ? "Acaba de llegar" : enPalabras(minutos)}</strong>
);
