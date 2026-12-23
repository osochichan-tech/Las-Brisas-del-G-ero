import { useCallback, useEffect, useState } from "react";

export type Aviso = { texto: string; boton?: string; alTocar?: () => void };

const DURA = 8_000;

/** El mensaje de abajo ("Mesa 4 cobrada" con su botón "Deshacer"). Uno a la vez: el nuevo reemplaza al anterior. */
export function useAviso() {
  const [aviso, setAviso] = useState<(Aviso & { id: number }) | null>(null);

  const avisar = useCallback((nuevo: Aviso) => setAviso((antes) => ({ ...nuevo, id: (antes?.id ?? 0) + 1 })), []);
  const quitar = useCallback(() => setAviso(null), []);

  useEffect(() => {
    if (!aviso) return;
    const reloj = setTimeout(quitar, DURA);
    return () => clearTimeout(reloj);
  }, [aviso, quitar]);

  return { aviso, avisar, quitar };
}
