// =============================================================================
// /barra — Las comandas confirmadas, con lo que sale de la barra: cócteles,
// la Torre de mariscos y bebidas. Qué va en cada una: ver helpers/estaciones.
// =============================================================================
import { EnSucursal } from "../components/Restaurante";
import { Riel } from "../components/Riel";

export default function BarraPage() {
  return (
    <EnSucursal>
      {(sucursal, cambiarSucursal) => (
        <Riel
          estacion="barra"
          sucursal={sucursal}
          cambiarSucursal={cambiarSucursal}
          titulo={(texto) => <><title>{texto}</title><meta name="robots" content="noindex" /></>}
        />
      )}
    </EnSucursal>
  );
}
