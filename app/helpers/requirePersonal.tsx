import { aparatoDe } from "./aparatos";
import type { Aparato } from "./puestos";
import { requireAdmin, vieneDeOtroSitio } from "./requireAdmin";

// Como requireAdmin, pero también deja pasar a los aparatos vinculados. Dice quién
// es, y cada endpoint revisa con puede() o trabajaEn() (en puestos) hasta dónde llega.
export async function requirePersonal(request: Request) {
  const { user, response } = await requireAdmin(request);
  if (user) return { quien: "dueño", nombre: "Dueño", id: `${user.id}`, response: null } as const;

  const aparato = vieneDeOtroSitio(request) ? null : await aparatoDe(request);
  if (!aparato) return { quien: null, nombre: null, id: null, response } as const;
  return { quien: aparato as Aparato, nombre: aparato.nombre, id: `aparato-${aparato.id}`, response: null } as const;
}
