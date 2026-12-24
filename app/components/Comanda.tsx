import type { ReactNode } from "react";
import { enPartes, pesos, type LineaComanda } from "../helpers/comanda";
import { donde, type Comanda as Datos, type Parte } from "../helpers/tablero";
import { pinturaDe } from "../helpers/pinturas";
import { Papel } from "./Papel";
import { Pintura } from "./Pintura";
import { Sello } from "./Sello";
import styles from "./Comanda.module.css";

const SELLOS = {
  nuevo: { tono: "pendiente", children: "Por confirmar" },
  preparando: { tono: "azul", children: "En preparación" },
  listo: { tono: "lleno", children: "Lista" },
  entregado: { tono: "gastado", children: "Entregada" },
  cancelado: { tono: "gastado", children: "Cancelada" },
} as const;

type Props = {
  titulo: string; // "Mesa 4", o el nombre de quien pidió
  // Los pedidos de la página no se reparten, y la cuenta de una mesa junta varias comandas: no tiene folio
  comanda: Pick<Datos, "lineas" | "total"> & Partial<Pick<Datos, "id" | "estado" | "partes" | "pagada">>;
  hora: ReactNode;
  precios?: boolean; // a quien prepara no le hacen falta
  pinturas?: boolean; // pero esto sí: de lejos se distingue un pulpo de un camarón
  sello?: boolean;
  cantidades?: number[] | null; // al corregir: las que lleva cada renglón
  alCambiar?: (renglon: number, cantidad: number) => void;
  className?: string;
  children?: ReactNode; // los botones
};

/** La hoja del block: folio en rojo, rayas azules y su margen. */
export function Comanda({ titulo, comanda, hora, precios, pinturas, sello, cantidades, alCambiar, className = "", children }: Props) {
  const { id, lineas, total } = comanda;
  return (
    <Papel className={`${styles.comanda} ${className}`} aria-label={id ? `${titulo}, comanda ${id}` : `Cuenta de la ${titulo.toLowerCase()}`}>
      <header className={styles.cabeza}>
        <h3 className={styles.titulo}>{titulo}</h3>
        {id && <span className={styles.folio}>N.º {String(id).padStart(4, "0")}</span>}
        <div className={styles.hora}>{hora}</div>
      </header>

      <ul className={styles.lineas}>
        {lineas.map((linea, i) => (
          <li key={i} className={styles.linea} data-quitado={cantidades?.[i] === 0}>
            <span className={styles.cantidad}>{cantidades?.[i] ?? linea.qty}</span>
            <Platillo {...linea} />
            {pinturas && <Pintura de={pinturaDe(linea.name)} className={styles.pintura} />}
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
        {sello && <Sellos {...comanda} />}
      </div>
    </Papel>
  );
}

/** En qué va. Si la barra ya terminó y la cocina no, lleva dos sellos; lo que ya se entregó no se menciona. */
function Sellos({ estado = "nuevo", partes = [], pagada }: Props["comanda"]) {
  const lista = donde(partes, "listo");
  const falta = donde(partes, "preparando");
  if (estado === "cancelado" || !(lista || falta)) return <Sello {...SELLOS[estado]} />;
  return (
    <>
      {pagada && <Sello tono="gastado">Pagada</Sello>}
      {lista && <Sello tono="lleno">Lista en {lista}</Sello>}
      {falta && <Sello tono="azul">En {falta}</Sello>}
    </>
  );
}

// "Camarones · Al ajillo": la categoría se necesita ("Naturales" ¿de qué?) pero lo que se busca es el platillo
export function Platillo({ name, size, note }: LineaComanda) {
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
      <button type="button" aria-label="Uno más" aria-disabled={cantidad === 50} onClick={() => alCambiar(Math.min(50, cantidad + 1))}>+</button>
      <output className="oculto" aria-live="polite">{cantidad}</output>
    </span>
  );
}
