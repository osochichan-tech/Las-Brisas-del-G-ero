// =============================================================================
// /mesas — La pantalla del mesero: a la izquierda lo que hay que hacer ahora,
// a la derecha el salón visto desde arriba. En el teléfono es una cosa a la vez.
// =============================================================================
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Link } from "react-router";
import { BarraAviso } from "../components/BarraAviso";
import { BarraRestaurante } from "../components/BarraRestaurante";
import { Boton } from "../components/Boton";
import { Cinta } from "../components/Cinta";
import { Comanda } from "../components/Comanda";
import { ComandaEditable } from "../components/ComandaEditable";
import { FranjaLlamada } from "../components/FranjaLlamada";
import { HojaMesa } from "../components/HojaMesa";
import { MesaPintada } from "../components/MesaPintada";
import { EnSucursal } from "../components/Restaurante";
import { Vacio } from "../components/Vacio";
import { pesos, SUCURSALES, type Sucursal } from "../helpers/comanda";
import { lasDe, lugar } from "../helpers/estaciones";
import { haceCuanto, porAtender, resumirMesas, type Accion, type Comanda as Datos, type Mesa, type Parte, type Pendiente } from "../helpers/tablero";
import { useAhora } from "../helpers/useAhora";
import { useAviso } from "../helpers/useAviso";
import { useMesas } from "../helpers/useMesas";
import { usePantallaEncendida } from "../helpers/usePantallaEncendida";
import { useTimbre } from "../helpers/useTimbre";
import styles from "./mesas.module.css";

export default function MesasPage() {
  return (
    <EnSucursal>
      {(sucursal, cambiarSucursal) => <Mesas sucursal={sucursal} cambiarSucursal={cambiarSucursal} />}
    </EnSucursal>
  );
}

function Mesas({ sucursal, cambiarSucursal }: { sucursal: Sucursal; cambiarSucursal?: () => void }) {
  const { aviso, avisar, quitar } = useAviso();
  const { tablero, desfase, fallo, reintentar, hacer } = useMesas(sucursal, (accion) =>
    avisar({ texto: "No se guardó. Revisa el internet.", boton: "Reintentar", alTocar: () => hacer(accion) }),
  );
  const ahora = useAhora(desfase);
  usePantallaEncendida();

  const pendientes = tablero && porAtender(tablero);
  const mesas = tablero ? resumirMesas(tablero) : [];
  const timbre = useTimbre(pendientes?.map(clave), { insistir: true });

  const [vista, setVista] = useState<"atender" | "mesas">("atender"); // solo cuenta en el teléfono
  const [abierta, setAbierta] = useState<number | null>(null);

  // En vez de preguntar "¿estás seguro?" cada vez, se hace y se puede deshacer
  const tocar = (accion: Accion, texto: string, alReves: Accion) => {
    hacer(accion);
    avisar({ texto, boton: "Deshacer", alTocar: () => hacer(alReves) });
  };
  const confirmar = ({ id, mesa, lineas }: Datos) =>
    tocar({ tipo: "confirmar", id, confirmada: true }, `La comanda de la mesa ${mesa} ya está en ${lugar(lasDe(lineas))}`, { tipo: "confirmar", id, confirmada: false });
  const entregar = ({ id, mesa }: Datos, { estacion }: Parte) =>
    tocar(
      { tipo: "parte", id, estacion, estado: "entregado", de: "listo" },
      `La mesa ${mesa} ya tiene lo de la ${estacion}`,
      { tipo: "parte", id, estacion, estado: "listo", de: "entregado" },
    );
  const corregir = ({ id }: Datos, cantidades: number[]) => hacer({ tipo: "corregir", id, cantidades });
  const cancelar = ({ id, mesa }: Datos) =>
    tocar({ tipo: "cancelar", id, cancelada: true }, `Se canceló la comanda de la mesa ${mesa}`, { tipo: "cancelar", id, cancelada: false });
  const cobrar = ({ numero, comandas, total }: Mesa) => {
    const ids = comandas.map((c) => c.id);
    setAbierta(null);
    tocar({ tipo: "cobrar", ids, cobrada: true }, `Mesa ${numero} pagó ${pesos(total)}`, { tipo: "cobrar", ids, cobrada: false });
  };

  const dibujar = (p: Pendiente) => {
    switch (p.tipo) {
      case "llamada":
        return (
          <FranjaLlamada
            llamada={p.de}
            total={mesas.find((m) => m.numero === p.de.mesa)?.total ?? 0}
            ahora={ahora}
            alAtender={() => hacer({ tipo: "atender", id: p.de.id })}
            alVerCuenta={() => setAbierta(p.de.mesa)}
          />
        );
      case "lista":
        return (
          <Comanda titulo={`Mesa ${p.de.mesa}`} comanda={p.de} hora={<Recoger parte={p.parte} hace={haceCuanto(p.parte.lista ?? p.de.pedida, ahora)} />}>
            <Boton tono="azul" className={styles.principal} onClick={() => entregar(p.de, p.parte)}>Ya la entregué</Boton>
          </Comanda>
        );
      case "nueva":
        return (
          <ComandaEditable comanda={p.de} ahora={ahora} alCorregir={(n) => corregir(p.de, n)} alCancelar={() => cancelar(p.de)}>
            <Boton className={styles.principal} onClick={() => confirmar(p.de)}>Mandar a {lugar(lasDe(p.de.lineas))}</Boton>
          </ComandaEditable>
        );
    }
  };

  return (
    <>
      <title>{`${pendientes?.length ? `(${pendientes.length}) ` : ""}Mesas de ${SUCURSALES[sucursal]}`}</title>
      <meta name="robots" content="noindex" />
      <BarraRestaurante pantalla="/mesas" sucursal={sucursal} cambiarSucursal={cambiarSucursal} timbre={timbre} />

      {pendientes && mesas.length > 0 ? (
        <main className={styles.pantalla} data-vista={vista}>
          <section className={styles.atender} aria-labelledby="atender">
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

          <section className={styles.mesas} aria-labelledby="mesas">
            <Cinta id="mesas" className={styles.cinta}>Mesas</Cinta>
            <div className={styles.plano}>
              {mesas.map((mesa) => <MesaPintada key={mesa.numero} mesa={mesa} alAbrir={() => setAbierta(mesa.numero)} />)}
            </div>
          </section>

          <nav className={styles.pestanas} aria-label="Qué ver">
            <button type="button" aria-pressed={vista === "atender"} onClick={() => setVista("atender")}>
              Por atender {pendientes.length > 0 && <span className={styles.cuenta}>{pendientes.length}</span>}
            </button>
            <button type="button" aria-pressed={vista === "mesas"} onClick={() => setVista("mesas")}>Mesas</button>
          </nav>
        </main>
      ) : (
        <main className={styles.espera}>
          {pendientes ? (
            <Vacio>Todavía no hay mesas. Dalas de alta en <Link to="/mesas/qr">Códigos QR</Link>.</Vacio>
          ) : fallo ? (
            <>
              <p>No se pudieron leer las mesas. Revisa el internet.</p>
              <Boton onClick={reintentar}>Intentar de nuevo</Boton>
            </>
          ) : (
            <p>Cargando las mesas…</p>
          )}
        </main>
      )}

      <HojaMesa
        mesa={mesas.find((m) => m.numero === abierta) ?? null}
        sucursal={sucursal}
        ahora={ahora}
        cerrar={() => setAbierta(null)}
        alCobrar={cobrar}
        alCorregir={corregir}
        alCancelar={cancelar}
      />
      <BarraAviso aviso={aviso} quitar={quitar} className={styles.aviso} />
    </>
  );
}

/** A dónde ir por ella: la cocina y la barra terminan cada una a su tiempo. */
const Recoger = ({ parte, hace }: { parte: Parte; hace: string }) => (
  <span className={styles.recoger}><strong>Recógela en la {parte.estacion}</strong> <span>{hace}</span></span>
);

const clave = (p: Pendiente) => (p.tipo === "lista" ? `lista-${p.de.id}-${p.parte.estacion}` : `${p.tipo}-${p.de.id}`);
