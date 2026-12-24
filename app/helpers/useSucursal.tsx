import { useState } from "react";
import { sucursalSchema, type Sucursal } from "./comanda";

const CLAVE = "brisas-sucursal";

/** En qué sucursal está este aparato. Se guarda aquí mismo: cada tableta tiene la suya. */
export function useSucursal() {
  const [sucursal, setSucursal] = useState<Sucursal | null>(() => sucursalSchema.safeParse(localStorage.getItem(CLAVE)).data ?? null);

  const escoger = (nueva: Sucursal | null) => {
    if (nueva) localStorage.setItem(CLAVE, nueva);
    else localStorage.removeItem(CLAVE);
    setSucursal(nueva);
  };

  return [sucursal, escoger] as const;
}
