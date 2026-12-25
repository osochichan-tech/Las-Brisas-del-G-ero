import { useState, type ReactNode } from "react";
import { haceCuanto, type Comanda as Datos } from "../helpers/tablero";
import { Boton } from "./Boton";
import { Comanda } from "./Comanda";
import styles from "./ComandaEditable.module.css";

type Props = {
  comanda: Datos;
  ahora: number;
  sello?: boolean;
  alCorregir: (cantidades: number[]) => void;
  alCancelar: () => void;
  children?: ReactNode; // el botón principal, a un lado de "Corregir"
  className?: string;
};

/** Una comanda a la que el mesero le puede cambiar cantidades, o cancelarla. */
export function ComandaEditable({ comanda, ahora, sello, alCorregir, alCancelar, children, className }: Props) {
  const [cantidades, setCantidades] = useState<number[] | null>(null); // null: no se está corrigiendo
  const sinNada = cantidades?.every((n) => n === 0);

  return (
    <Comanda
      titulo={`Mesa ${comanda.mesa}`}
      comanda={comanda}
      hora={`Pidió ${haceCuanto(comanda.pedida, ahora)}`}
      precios={!cantidades}
      sello={sello && !cantidades}
      cantidades={cantidades}
      alCambiar={(renglon, nueva) => setCantidades((antes) => antes && antes.map((n, i) => (i === renglon ? nueva : n)))}
      className={className}
    >
      {cantidades ? (
        <>
          {sinNada && <p className={styles.pista}>Si ya no quieren nada, cancélala.</p>}
          <Boton
            aria-disabled={sinNada}
            onClick={() => {
              if (sinNada) return;
              alCorregir(cantidades);
              setCantidades(null);
            }}
          >
            Guardar
          </Boton>
          <Boton tono="contorno" onClick={() => setCantidades(null)}>Dejar igual</Boton>
          <Boton tono="texto" className={styles.cancelar} onClick={alCancelar}>Cancelar la comanda</Boton>
        </>
      ) : (
        <>
          {children}
          {/* Lo pagado ya no se corrige: primero se deshace el pago */}
          {!comanda.pagada && <Boton tono="contorno" onClick={() => setCantidades(comanda.lineas.map((l) => l.qty))}>Corregir</Boton>}
        </>
      )}
    </Comanda>
  );
}
