import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import type { Sucursal } from "../helpers/comanda";
import { useSucursal } from "../helpers/useSucursal";
import { EscogerSucursal } from "./EscogerSucursal";
import { FlootRealtimeProvider } from "./FlootRealtimeProvider";
import { AdminRoute } from "./ProtectedRoute";
import styles from "./Restaurante.module.css";

type Props = {
  children: (sucursal: Sucursal, cambiarSucursal: () => void) => ReactNode;
  className?: string;
};

/** Lo que comparten Mesas, Cocina y Códigos QR: pide sesión, conecta los avisos en vivo y pregunta la sucursal. */
export function Restaurante({ children, className = "" }: Props) {
  const [sucursal, escoger] = useSucursal();
  return (
    <AdminRoute>
      <FlootRealtimeProvider>
        {/* reducedMotion="user": quien pidió menos movimiento solo ve fundidos */}
        <MotionConfig reducedMotion="user">
          <div className={`restaurante ${styles.madera} ${className}`}>
            {sucursal ? children(sucursal, () => escoger(null)) : <EscogerSucursal escoger={escoger} />}
          </div>
        </MotionConfig>
      </FlootRealtimeProvider>
    </AdminRoute>
  );
}
