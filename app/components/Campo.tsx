import { useId, type ComponentProps } from "react";
import styles from "./Campo.module.css";

type Props = ComponentProps<"input"> & { titulo: string; error?: string | false };

/** Un renglón para escribir, con su nombre arriba y, si algo está mal, qué corregir. */
export function Campo({ titulo, error, className = "", ...resto }: Props) {
  const id = useId();
  return (
    <div className={`${styles.campo} ${className}`}>
      <label htmlFor={id}>{titulo}</label>
      <input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...resto} />
      {error && <p id={`${id}-error`}>{error}</p>}
    </div>
  );
}
