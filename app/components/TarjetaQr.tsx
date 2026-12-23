import { cartaDeMesa, dibujarQr } from "../helpers/codigoQr";
import { SUCURSALES, type Sucursal } from "../helpers/comanda";
import { Cinta } from "./Cinta";
import styles from "./TarjetaQr.module.css";

const LOGO = "/_cdn/static/3fe4e4aa-74ed-4bf9-b8cc-5fe3d3efda33-logo.png";

/** Lo que va pegado en la mesa: el código y cómo se usa. */
export function TarjetaQr({ sucursal, mesa, className = "" }: { sucursal: Sucursal; mesa: { numero: number; codigo: string }; className?: string }) {
  const { lado, trazo } = dibujarQr(cartaDeMesa(sucursal, mesa));
  return (
    <article className={`${styles.tarjeta} ${className}`}>
      <img src={LOGO} alt="Las Brisas del Güero" width={900} height={486} />
      <Cinta className={styles.mesa}>Mesa {mesa.numero}</Cinta>
      {/* crispEdges: orillas sin difuminar, para que la cámara distinga bien cada cuadrito */}
      <svg viewBox={`0 0 ${lado} ${lado}`} shapeRendering="crispEdges" role="img" aria-label={`Código QR de la mesa ${mesa.numero}`}>
        <path d={trazo} fill="#22170f" />
      </svg>
      <ol>
        <li>Apunta la cámara de tu celular al código.</li>
        <li>Escoge lo que se te antoje y mándalo.</li>
        <li>Tu mesero lo confirma contigo.</li>
      </ol>
      <p>Sucursal {SUCURSALES[sucursal]}</p>
    </article>
  );
}
