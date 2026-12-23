import type { ReactNode } from "react";
import { enPartes, pesos, type LineaComanda } from "../helpers/comanda";
import type { Comanda as Datos } from "../helpers/tablero";
import { Papel } from "./Papel";
import { Sello } from "./Sello";
import styles from "./Comanda.module.css";

const SELLOS = {
  nuevo: { tono: "pendiente", children: "Por confirmar" },
  preparando: { tono: "azul", children: "En la cocina" },
  listo: { tono: "lleno", children: "Lista" },
  entregado: { tono: "gastado", children: "Entregada" },
  cancelado: { tono: "gastado", children: "Cancelada" },
} as const;

type Props = {
  titulo: string; // "Mesa 4", o el nombre de quien pidió
  comanda: Pick<Datos, "id" | "estado" | "lineas" | "total">;
  hora: ReactNode;
  precios?: boolean; // en la cocina no hacen falta
  sello?: boolean;
  cantidades?: number[] | null; // al corregir: las que lleva cada renglón
  alCambiar?: (renglon: number, cantidad: number) => void;
  className?: string;
  children?: ReactNode; // los botones
};

/** La comanda en papel, igual a la que ve el cliente en su teléfono. */
export function Comanda({ titulo, comanda, hora, precios, sello, cantidades, alCambiar, className = "", children }: Props) {
  const { id, estado, lineas, total } = comanda;
  return (
    <Papel className={className} aria-label={`${titulo}, comanda ${id}`}>
      <header className={styles.cabeza}>
        <h3 className={styles.titulo}>{titulo}</h3>
        <span className={styles.folio}>N.º {id}</span>
        <div className={styles.hora}>{hora}</div>
      </header>

      <ul className={styles.lineas}>
        {lineas.map((linea, i) => (
          <li key={i} className={styles.linea} data-corrigiendo={Boolean(cantidades)} data-quitado={cantidades?.[i] === 0}>
            {!cantidades && <span className={styles.cantidad}>{linea.qty}</span>}
            <Platillo {...linea} />
            {cantidades ? (
              <Cantidad de={linea.name} cantidad={cantidades[i]} alCambiar={(n) => alCambiar?.(i, n)} />
            ) : (
              precios && <span className={styles.precio}>{pesos(linea.price * linea.qty)}</span>
            )}
          </li>
        ))}
      </ul>

      {precios && (
        <p className={styles.total}>
          <span>Total</span>
          <span>{pesos(total)}</span>
        </p>
      )}
      <div className={styles.pie}>
        {children}
        {sello && <Sello {...SELLOS[estado]} />}
      </div>
    </Papel>
  );
}

// "Camarones · Al ajillo": la categoría se necesita ("Naturales" ¿de qué?) pero lo que se busca es el platillo
function Platillo({ name, size, note }: LineaComanda) {
  const [categoria, platillo] = enPartes(name);
  return (
    <span className={styles.que}>
      {categoria && <span className={styles.categoria}>{categoria} </span>}
      <strong>{platillo}</strong>
      {size && <span className={styles.tamano}> {size}</span>}
      {note && <span className={styles.nota}>{note}</span>}
    </span>
  );
}

function Cantidad({ de, cantidad, alCambiar }: { de: string; cantidad: number; alCambiar: (n: number) => void }) {
  return (
    <span className={styles.contador} role="group" aria-label={`Cantidad de ${de}`}>
      <button type="button" aria-label="Uno menos" aria-disabled={cantidad === 0} onClick={() => alCambiar(Math.max(0, cantidad - 1))}>−</button>
      <output aria-live="polite">{cantidad}</output>
      <button type="button" aria-label="Uno más" aria-disabled={cantidad === 50} onClick={() => alCambiar(Math.min(50, cantidad + 1))}>+</button>
    </span>
  );
}
