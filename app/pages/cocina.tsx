// =============================================================================
// /cocina — Las comandas confirmadas, con lo que sale de la cocina.
// =============================================================================
import { EnSucursal } from "../components/Restaurante";
import { Riel } from "../components/Riel";

export default function CocinaPage() {
  return (
    <EnSucursal>
      {(sucursal, cambiarSucursal) => (
        <Riel
          estacion="cocina"
          sucursal={sucursal}
          cambiarSucursal={cambiarSucursal}
          titulo={(texto) => <><title>{texto}</title><meta name="robots" content="noindex" /></>}
        />
      )}
    </EnSucursal>
  );
}
