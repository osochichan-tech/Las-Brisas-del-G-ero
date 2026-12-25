import styles from "./Pestanas.module.css";

type Props<T> = {
  opciones: { valor: T; texto: string; cuantos?: number }[];
  valor: T;
  alEscoger: (valor: T) => void;
  className?: string;
};

/** En el teléfono no caben dos cosas a la vez: estas pestañas dicen cuál se ve. Van abajo, donde llega el pulgar. */
export function Pestanas<T extends string>({ opciones, valor, alEscoger, className = "" }: Props<T>) {
  return (
    <nav className={`${styles.pestanas} ${className}`} aria-label="Qué ver">
      {opciones.map((opcion) => (
        <button key={opcion.valor} type="button" aria-pressed={opcion.valor === valor} onClick={() => alEscoger(opcion.valor)}>
          {opcion.texto} {Boolean(opcion.cuantos) && <span>{opcion.cuantos}</span>}
        </button>
      ))}
    </nav>
  );
}
