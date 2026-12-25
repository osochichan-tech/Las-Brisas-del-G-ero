// =============================================================================
// /cocina — Las comandas confirmadas, con lo que sale de la cocina.
// =============================================================================
import { BarraAviso } from "../components/BarraAviso";
import { BarraRestaurante } from "../components/BarraRestaurante";
import { EnSucursal } from "../components/Restaurante";
import { Riel } from "../components/Riel";
import { SUCURSALES, type Sucursal } from "../helpers/comanda";
import { conDeshacer } from "../helpers/conDeshacer";
import { porPreparar } from "../helpers/tablero";
import { useAhora } from "../helpers/useAhora";
import { useAviso } from "../helpers/useAviso";
import { useMesas } from "../helpers/useMesas";
import { usePantallaEncendida } from "../helpers/usePantallaEncendida";
import { useTimbre } from "../helpers/useTimbre";

export default function CocinaPage() {
  return (
    <EnSucursal>
      {(sucursal, cambiarSucursal) => <Cocina sucursal={sucursal} cambiarSucursal={cambiarSucursal} />}
    </EnSucursal>
  );
}

function Cocina({ sucursal, cambiarSucursal }: { sucursal: Sucursal; cambiarSucursal?: () => void }) {
  const { aviso, avisar, quitar } = useAviso();
  const { tablero, desfase, fallo, reintentar, hacer } = useMesas(sucursal, avisar);
  const ahora = useAhora(desfase);
  usePantallaEncendida();

  const tareas = tablero && porPreparar(tablero, "cocina");
  // Con las cantidades en la clave también suena si corrigen una que ya estaba colgada
  const timbre = useTimbre(tareas?.map(({ de }) => `nueva-${de.id}-${de.lineas.map((l) => l.qty)}`), { insistir: false });

  return (
    <>
      <title>{`${tareas?.length ? `(${tareas.length}) ` : ""}Cocina de ${SUCURSALES[sucursal]}`}</title>
      <meta name="robots" content="noindex" />
      <BarraRestaurante pantalla="/cocina" sucursal={sucursal} cambiarSucursal={cambiarSucursal} timbre={timbre} />

      <main>
        <Riel
          estacion="cocina"
          tareas={tareas}
          fallo={fallo}
          reintentar={reintentar}
          ahora={ahora}
          vacio="Nada pendiente. Cuando el mesero mande algo para la cocina, se cuelga aquí."
          boton="Ya está"
          alTocar={({ de }) => conDeshacer(hacer, avisar).yaEsta(de, "cocina")}
        />
      </main>
      <BarraAviso aviso={aviso} quitar={quitar} />
    </>
  );
}
