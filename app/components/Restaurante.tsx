import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import type { Sucursal } from "../helpers/comanda";
import { useQuien } from "../helpers/useQuien";
import { useSucursal } from "../helpers/useSucursal";
import { EscogerSucursal } from "./EscogerSucursal";
import { FlootRealtimeProvider } from "./FlootRealtimeProvider";
import { PersonalRoute } from "./ProtectedRoute";

/** El marco de las pantallas del restaurante: revisa quién entra, conecta los avisos en vivo y pone la madera. */
export function Restaurante({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <PersonalRoute>
      <FlootRealtimeProvider>
        {/* reducedMotion="user": quien pidió menos movimiento solo ve fundidos */}
        <MotionConfig reducedMotion="user">
          <div className={`restaurante tablas ${className}`}>{children}</div>
        </MotionConfig>
      </FlootRealtimeProvider>
    </PersonalRoute>
  );
}

type DeUnaSucursal = (sucursal: Sucursal, cambiarSucursal?: () => void) => ReactNode;

/** El mismo marco para lo que es de una sucursal (Mesas, Cocina, Barra…). Un aparato vinculado ya trae la suya;
 *  al dueño se le pregunta la primera vez, y la puede cambiar en el menú. */
export function EnSucursal({ children }: { children: DeUnaSucursal }) {
  const quien = useQuien();
  const [escogida, escoger] = useSucursal();

  const dibujar = () => {
    if (quien && quien !== "dueño") return children(quien.sucursal);
    return escogida ? children(escogida, () => escoger(null)) : <EscogerSucursal escoger={escoger} />;
  };
  return <Restaurante>{dibujar()}</Restaurante>;
}
