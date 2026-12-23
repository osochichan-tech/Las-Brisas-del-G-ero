import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import type { Sucursal } from "../helpers/comanda";
import { useSucursal } from "../helpers/useSucursal";
import { EscogerSucursal } from "./EscogerSucursal";
import { FlootRealtimeProvider } from "./FlootRealtimeProvider";
import { AdminRoute } from "./ProtectedRoute";

/** El marco de las pantallas del restaurante: pide sesión, conecta los avisos en vivo y pone la madera. */
export function Restaurante({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <AdminRoute>
      <FlootRealtimeProvider>
        {/* reducedMotion="user": quien pidió menos movimiento solo ve fundidos */}
        <MotionConfig reducedMotion="user">
          <div className={`restaurante tablas ${className}`}>{children}</div>
        </MotionConfig>
      </FlootRealtimeProvider>
    </AdminRoute>
  );
}

/** El mismo marco para lo que es de una sucursal (Mesas, Cocina, Barra, Códigos QR). Si el aparato no tiene, se la pregunta. */
export function EnSucursal({ children }: { children: (sucursal: Sucursal, cambiarSucursal: () => void) => ReactNode }) {
  const [sucursal, escoger] = useSucursal();
  return (
    <Restaurante>
      {sucursal ? children(sucursal, () => escoger(null)) : <EscogerSucursal escoger={escoger} />}
    </Restaurante>
  );
}
