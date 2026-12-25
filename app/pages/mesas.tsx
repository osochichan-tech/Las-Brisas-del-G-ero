// =============================================================================
// /mesas — Para el teléfono o la tableta que se trae en la mano: a la izquierda lo
// que hay que hacer ahora, también lo de la barra; a la derecha, el salón visto
// desde arriba. En el teléfono es una cosa a la vez.
// =============================================================================
import { useState } from "react";
import { Link } from "react-router";
import { BarraAviso } from "../components/BarraAviso";
import { BarraRestaurante } from "../components/BarraRestaurante";
import { Boton } from "../components/Boton";
import { Cinta } from "../components/Cinta";
import { Cobro } from "../components/Cobro";
import { Hoja } from "../components/Hoja";
import { HojaMesa } from "../components/HojaMesa";
import { MesaPintada } from "../components/MesaPintada";
import { Pestanas } from "../components/Pestanas";
import { PorAtender } from "../components/PorAtender";
import { EnSucursal } from "../components/Restaurante";
import { Vacio } from "../components/Vacio";
import { SUCURSALES, type Sucursal } from "../helpers/comanda";
import { conDeshacer } from "../helpers/conDeshacer";
import { paraElTimbre, porAtender, resumirMesas } from "../helpers/tablero";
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
  const { tablero, desfase, fallo, reintentar, hacer } = useMesas(sucursal, avisar);
  const ahora = useAhora(desfase);
  usePantallaEncendida();

  const pendientes = tablero && porAtender(tablero);
  const mesas = tablero ? resumirMesas(tablero) : [];
  const timbre = useTimbre(pendientes && paraElTimbre(pendientes), { insistir: true });

  const [vista, setVista] = useState<"atender" | "mesas">("atender"); // solo cuenta en el teléfono

  // La mesa que se ve de cerca. Al cerrar no se olvida cuál era: así la hoja no se vacía mientras se va
  const [hoja, setHoja] = useState({ abierta: false, numero: 0, cobrar: false });
  const abrir = (numero: number, cobrar = false) => setHoja({ abierta: true, numero, cobrar });
  const cerrar = () => setHoja((antes) => ({ ...antes, abierta: false }));
  const deCerca = mesas.find((m) => m.numero === hoja.numero);

  const { cancelar, mandarCuenta } = conDeshacer(hacer, avisar);

  return (
    <>
      <title>{`${pendientes?.length ? `(${pendientes.length}) ` : ""}Mesas de ${SUCURSALES[sucursal]}`}</title>
      <meta name="robots" content="noindex" />
      <BarraRestaurante pantalla="/mesas" sucursal={sucursal} cambiarSucursal={cambiarSucursal} timbre={timbre} />

      {pendientes && mesas.length > 0 ? (
        <main className={styles.pantalla} data-vista={vista}>
          <PorAtender pendientes={pendientes} mesas={mesas} ahora={ahora} hacer={hacer} avisar={avisar} alCobrar={(numero) => abrir(numero, true)} className={styles.atender} />

          <section className={styles.mesas} aria-labelledby="mesas">
            <Cinta id="mesas" className={styles.cinta}>Mesas</Cinta>
            <div className={styles.plano}>
              {mesas.map((mesa) => <MesaPintada key={mesa.numero} mesa={mesa} alAbrir={() => abrir(mesa.numero)} />)}
            </div>
          </section>

          <Pestanas
            opciones={[{ valor: "atender", texto: "Por atender", cuantos: pendientes.length }, { valor: "mesas", texto: "Mesas" }]}
            valor={vista}
            alEscoger={setVista}
          />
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

      <Hoja titulo={`Mesa ${hoja.numero}`} abierta={hoja.abierta} cerrar={cerrar}>
        {deCerca &&
          (hoja.cobrar ? (
            <Cobro mesa={deCerca} hacer={hacer} avisar={avisar} cerrar={cerrar} />
          ) : (
            <HojaMesa
              mesa={deCerca}
              sucursal={sucursal}
              ahora={ahora}
              alCobrar={() => abrir(hoja.numero, true)}
              alMandarCuenta={() => {
                cerrar();
                mandarCuenta(hoja.numero);
              }}
              alCorregir={({ id }, cantidades) => hacer({ tipo: "corregir", id, cantidades })}
              alCancelar={cancelar}
            />
          ))}
      </Hoja>
      <BarraAviso aviso={aviso} quitar={quitar} className={styles.aviso} />
    </>
  );
}
