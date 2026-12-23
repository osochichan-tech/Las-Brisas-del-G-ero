import { SUCURSALES, type Sucursal } from "../helpers/comanda";
import { Centro } from "./Centro";
import styles from "./EscogerSucursal.module.css";

/** La primera vez en cada aparato: así la tableta de Cubitos no recibe los pedidos de Plutarco. */
export function EscogerSucursal({ escoger, className }: { escoger: (sucursal: Sucursal) => void; className?: string }) {
  return (
    <Centro titulo="¿En qué sucursal está este aparato?" className={className}>
      <title>Escoge tu sucursal</title>
      <p>Solo se pregunta una vez. Lo puedes cambiar después en el menú.</p>
      <div className={styles.opciones}>
        {Object.entries(SUCURSALES).map(([clave, nombre]) => (
          <button key={clave} type="button" onClick={() => escoger(clave as Sucursal)}>{nombre}</button>
        ))}
      </div>
    </Centro>
  );
}
