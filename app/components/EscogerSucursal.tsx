import { SUCURSALES, type Sucursal } from "../helpers/comanda";
import styles from "./EscogerSucursal.module.css";

const LOGO = "/_cdn/static/3fe4e4aa-74ed-4bf9-b8cc-5fe3d3efda33-logo.png";

/** La primera vez en cada aparato: así la tableta de Cubitos no recibe los pedidos de Plutarco. */
export function EscogerSucursal({ escoger, className = "" }: { escoger: (sucursal: Sucursal) => void; className?: string }) {
  return (
    <main className={`${styles.centro} ${className}`}>
      <title>Escoge tu sucursal</title>
      <img src={LOGO} alt="Las Brisas del Güero" width={900} height={486} />
      <h1>¿En qué sucursal está este aparato?</h1>
      <p>Solo se pregunta una vez. Lo puedes cambiar después en el menú.</p>
      <div className={styles.opciones}>
        {Object.entries(SUCURSALES).map(([clave, nombre]) => (
          <button key={clave} type="button" onClick={() => escoger(clave as Sucursal)}>{nombre}</button>
        ))}
      </div>
    </main>
  );
}
