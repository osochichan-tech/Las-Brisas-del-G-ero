import { useEffect, useState } from "react";

/** La hora, para los "hace 5 min". Se actualiza sola.
 *  desfase: cuánto va adelantado o atrasado el reloj de este aparato contra el del servidor, en milisegundos. */
export function useAhora(desfase: number) {
  const [ahora, setAhora] = useState(() => Date.now() + desfase);

  useEffect(() => {
    const poner = () => setAhora(Date.now() + desfase);
    poner();
    const reloj = setInterval(poner, 10_000);
    document.addEventListener("visibilitychange", poner); // al volver a la pestaña, de inmediato
    return () => {
      clearInterval(reloj);
      document.removeEventListener("visibilitychange", poner);
    };
  }, [desfase]);

  return ahora;
}
