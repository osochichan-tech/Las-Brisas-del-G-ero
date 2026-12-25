// =============================================================================
// /barra — Para la tableta que se queda en la barra. Quien está ahí también
// atiende las mesas, así que tiene todo: a la izquierda lo que prepara (cócteles,
// la Torre de mariscos y bebidas, ver helpers/estaciones), y a la derecha lo que
// piden las mesas y las cuentas. En el teléfono es una cosa a la vez.
// =============================================================================
import { motion } from "motion/react";
import { useState } from "react";
import { BarraAviso } from "../components/BarraAviso";
import { BarraRestaurante } from "../components/BarraRestaurante";
import { Cobro } from "../components/Cobro";
import { Cuentas } from "../components/Cuentas";
import { Hoja } from "../components/Hoja";
import { Pestanas } from "../components/Pestanas";
import { PorAtender } from "../components/PorAtender";
import { EnSucursal } from "../components/Restaurante";
import { Riel } from "../components/Riel";
import { SUCURSALES, type Sucursal } from "../helpers/comanda";
import { conDeshacer } from "../helpers/conDeshacer";
import { paraElTimbre, porAtender, porPreparar, resumirMesas } from "../helpers/tablero";
import { useAhora } from "../helpers/useAhora";
import { useAviso } from "../helpers/useAviso";
import { useMesas } from "../helpers/useMesas";
import { usePantallaEncendida } from "../helpers/usePantallaEncendida";
import { useTimbre } from "../helpers/useTimbre";
import styles from "./barra.module.css";

export default function BarraPage() {
  return (
    <EnSucursal>
      {(sucursal, cambiarSucursal) => <Barra sucursal={sucursal} cambiarSucursal={cambiarSucursal} />}
    </EnSucursal>
  );
}

function Barra({ sucursal, cambiarSucursal }: { sucursal: Sucursal; cambiarSucursal?: () => void }) {
  const { aviso, avisar, quitar } = useAviso();
  const { tablero, desfase, fallo, reintentar, hacer } = useMesas(sucursal, avisar);
  const ahora = useAhora(desfase);
  usePantallaEncendida();

  const pendientes = tablero && porAtender(tablero);
  const tareas = tablero && porPreparar(tablero, "barra"); // estas cuelgan de la barra
  const loDemas = pendientes?.filter((p) => p.tipo !== "preparar") ?? [];
  const mesas = tablero ? resumirMesas(tablero) : [];
  const timbre = useTimbre(pendientes && paraElTimbre(pendientes), { insistir: true });

  const [vista, setVista] = useState<"preparar" | "atender">("preparar"); // solo cuenta en el teléfono

  // La mesa que se está cobrando. Al cerrar no se olvida cuál era: así la hoja no se vacía mientras se va
  const [hoja, setHoja] = useState({ abierta: false, numero: 0 });
  const cobrar = (numero: number) => setHoja({ abierta: true, numero });
  const cerrar = () => setHoja((antes) => ({ ...antes, abierta: false }));
  const deCerca = mesas.find((m) => m.numero === hoja.numero);

  return (
    <>
      <title>{`${pendientes?.length ? `(${pendientes.length}) ` : ""}Barra de ${SUCURSALES[sucursal]}`}</title>
      <meta name="robots" content="noindex" />
      <BarraRestaurante pantalla="/barra" sucursal={sucursal} cambiarSucursal={cambiarSucursal} timbre={timbre} />

      <main className={styles.pantalla} data-vista={vista}>
        <Riel
          estacion="barra"
          tareas={tareas}
          fallo={fallo}
          reintentar={reintentar}
          ahora={ahora}
          vacio="Nada por preparar. Lo que mandes a la barra se cuelga aquí."
          boton="Ya la entregué"
          alTocar={({ de, parte }) => conDeshacer(hacer, avisar).entregar(de, parte)}
          className={styles.pared}
        />

        {tablero && (
          <>
            {/* layoutScroll: esta columna se recorre sola, y sin esto lo que se acomoda brincaría */}
            <motion.div layoutScroll className={styles.lado}>
              <PorAtender pendientes={loDemas} mesas={mesas} ahora={ahora} hacer={hacer} avisar={avisar} alCobrar={cobrar} cuentaCompleta />
              <Cuentas mesas={mesas} cobradas={tablero.cobradas} ahora={ahora} hacer={hacer} avisar={avisar} alCobrar={cobrar} />
            </motion.div>
            <Pestanas
              opciones={[
                { valor: "preparar", texto: "Por preparar", cuantos: tareas?.length },
                { valor: "atender", texto: "Por atender", cuantos: loDemas.length },
              ]}
              valor={vista}
              alEscoger={setVista}
            />
          </>
        )}
      </main>

      <Hoja titulo={`Mesa ${hoja.numero}`} abierta={hoja.abierta} cerrar={cerrar}>
        {deCerca && <Cobro mesa={deCerca} hacer={hacer} avisar={avisar} cerrar={cerrar} />}
      </Hoja>
      <BarraAviso aviso={aviso} quitar={quitar} className={styles.aviso} />
    </>
  );
}
