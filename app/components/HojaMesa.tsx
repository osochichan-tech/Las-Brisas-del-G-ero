import { Drawer } from "vaul";
import { cartaDeMesa } from "../helpers/codigoQr";
import { pesos, type Sucursal } from "../helpers/comanda";
import type { Comanda, Mesa } from "../helpers/tablero";
import { useMediaQuery } from "../helpers/useMediaQuery";
import { Boton, BotonEnlace } from "./Boton";
import { ComandaEditable } from "./ComandaEditable";
import { Pintura } from "./Pintura";
import styles from "./HojaMesa.module.css";

type Props = {
  mesa: Mesa | null; // null: cerrada
  sucursal: Sucursal;
  ahora: number;
  cerrar: () => void;
  alCobrar: (mesa: Mesa) => void;
  alCorregir: (comanda: Comanda, cantidades: number[]) => void;
  alCancelar: (comanda: Comanda) => void;
  className?: string;
};

/** Una mesa de cerca, con sus comandas encima. En el teléfono sube desde abajo y se quita jalándola; en la tableta entra por la derecha. */
export function HojaMesa({ mesa, cerrar, className = "", ...resto }: Props) {
  const ancha = useMediaQuery("(min-width: 48rem)");
  return (
    <Drawer.Root open={mesa !== null} onOpenChange={(abierta) => !abierta && cerrar()} direction={ancha ? "right" : "bottom"}>
      <Drawer.Portal>
        <Drawer.Overlay className={styles.fondo} />
        <Drawer.Content className={`restaurante ${styles.hoja} ${className}`} aria-describedby={undefined}>
          {!ancha && <Drawer.Handle className={styles.jaladera} />}
          {mesa && <Cuenta mesa={mesa} {...resto} />}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

function Cuenta({ mesa, sucursal, ahora, alCobrar, alCorregir, alCancelar }: Omit<Props, "cerrar" | "className"> & { mesa: Mesa }) {
  const { numero, codigo, comandas, total } = mesa;
  const faltan = comandas.filter((c) => c.estado !== "entregado").length;
  return (
    <>
      <div className={styles.cabeza}>
        <Drawer.Title className={styles.titulo}>Mesa {numero}</Drawer.Title>
        <Drawer.Close asChild><Boton tono="tinta">Cerrar</Boton></Drawer.Close>
      </div>

      <div className={styles.comandas}>
        {comandas.length === 0 && (
          <div className={styles.vacia}>
            <Pintura de="cubiertos" className={styles.cubiertos} />
            <p>No tiene nada pedido.</p>
          </div>
        )}
        {comandas.map((c) => (
          <ComandaEditable key={c.id} comanda={c} ahora={ahora} sello alCorregir={(cantidades) => alCorregir(c, cantidades)} alCancelar={() => alCancelar(c)} />
        ))}
      </div>

      <div className={styles.pie}>
        {comandas.length > 0 && (
          <>
            {comandas.length > 1 && <p className={styles.total}><span>Toda la mesa</span><span>{pesos(total)}</span></p>}
            {faltan > 0 && <p className={styles.falta}>{faltan === 1 ? "Todavía falta entregar una comanda." : `Todavía faltan entregar ${faltan} comandas.`}</p>}
            <Boton onClick={() => alCobrar(mesa)}>Ya pagó {pesos(total)}</Boton>
          </>
        )}
        {codigo && <BotonEnlace tono="contorno" href={cartaDeMesa(sucursal, { numero, codigo })} target="_blank" rel="noopener">Tomarle un pedido</BotonEnlace>}
      </div>
    </>
  );
}
