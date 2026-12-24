import type { paraElTelefono } from "../../helpers/comanda";
import type { OrderStatus } from "../../helpers/schema";

// Lo llama la página de Cloudflare; responde JSON normal.
// error: "invalido" (400), "servidor" (500)
export type OutputType = {
  pedidos: { folio: string; estado: OrderStatus; pagada: boolean; total: number; lineas: ReturnType<typeof paraElTelefono> }[];
};
