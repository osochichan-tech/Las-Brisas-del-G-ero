import superjson from "superjson";
import type { Banco, Pago } from "../../helpers/cobro";
import type { Sucursal } from "../../helpers/comanda";

export type PagoDeHoy = Pago & {
  sucursal: Sucursal;
  cobradoPor: string; // el aparato que lo anotó ("Tableta de la barra"), o "Dueño"
  quitadoPor: string | null; // si se quitó ya no cuenta en las sumas, pero el dueño lo ve: así el dinero no desaparece sin que se note
};
export type OutputType = {
  pagos: PagoDeHoy[]; // los de hoy, el más reciente primero
  banco: Banco | null; // null: todavía no lo ponen, y a los clientes no se les ofrece transferir
};

export async function getCaja(init?: RequestInit): Promise<OutputType> {
  const result = await fetch(`/_api/admin/caja`, { method: "GET", ...init });
  const data = superjson.parse<OutputType | { error: string }>(await result.text());
  if ("error" in data) throw new Error(data.error);
  return data;
}
