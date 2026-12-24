import type { comandaConFolio } from "../../helpers/mesas";

// Lo llama la página de Cloudflare con JSON normal: { sucursal, mesa, codigo, folio, lineas }.
// La revisión del cuerpo está en helpers/comanda (leerEnvio).
// error: "invalido" (400), "mesa" (403), "carta" (409), "muchos" (429), "servidor" (500)
export type OutputType = NonNullable<Awaited<ReturnType<typeof comandaConFolio>>>;
