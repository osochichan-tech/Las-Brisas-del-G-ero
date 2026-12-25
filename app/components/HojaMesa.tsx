import { cartaDeMesa } from "../helpers/codigoQr";
import { pesos, type Sucursal } from "../helpers/comanda";
import type { Comanda, Mesa } from "../helpers/tablero";
import { Boton, BotonEnlace } from "./Boton";
import { ComandaEditable } from "./ComandaEditable";
import { CuerpoHoja, PieHoja } from "./Hoja";
import { Pintura } from "./Pintura";
import styles from "./HojaMesa.module.css";

type Props = {
  mesa: Mesa;
  sucursal: Sucursal;
  ahora: number;
  alCobrar: () => void;
  alMandarCuenta: () => void;
  alCorregir: (comanda: Comanda, cantidades: number[]) => void;
  alCancelar: (comanda: Comanda) => void;
  className?: string;
};

/** Lo que lleva pedido una mesa, para el mesero. Va dentro de una Hoja. */
export function HojaMesa({ mesa, sucursal, ahora, alCobrar, alMandarCuenta, alCorregir, alCancelar, className = "" }: Props) {
  const { numero, codigo, comandas, pagos, falta, cuenta } = mesa;
  const faltan = comandas.filter((c) => c.estado !== "entregado").length;
  return (
    <>
      <CuerpoHoja className={className}>
        {comandas.length === 0 && (
          <div className={styles.vacia}>
            <Pintura de="cubiertos" className={styles.cubiertos} />
            <p>No tiene nada pedido.</p>
          </div>
        )}
        {comandas.map((c) => (
          <ComandaEditable key={c.id} comanda={c} ahora={ahora} sello alCorregir={(cantidades) => alCorregir(c, cantidades)} alCancelar={() => alCancelar(c)} />
        ))}
      </CuerpoHoja>

      <PieHoja>
        {faltan > 0 && <p className={styles.falta}>{faltan === 1 ? "Todavía falta entregar una comanda." : `Todavía faltan entregar ${faltan} comandas.`}</p>}
        {falta !== 0 && (
          <>
            {pagos.length > 0 && <p>Pagan entre varios: ya dieron {pesos(mesa.total - falta)} de {pesos(mesa.total)}.</p>}
            <Boton onClick={alCobrar}>{falta > 0 ? `Cobrar ${pesos(falta)}` : `Regresarles ${pesos(-falta)}`}</Boton>
            {cuenta ? <p>La cuenta ya está en la barra.</p> : <Boton tono="contorno" onClick={alMandarCuenta}>Mandar la cuenta a la barra</Boton>}
          </>
        )}
        {codigo && <BotonEnlace tono="contorno" href={cartaDeMesa(sucursal, { numero, codigo })} target="_blank" rel="noopener">Tomarle un pedido</BotonEnlace>}
      </PieHoja>
    </>
  );
}
