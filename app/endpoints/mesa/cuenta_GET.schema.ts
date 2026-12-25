import type { CuentaDelCliente } from "../../helpers/cuentaDelCliente";

// Lo llama la página de Cloudflare; responde JSON normal.
// error: "invalido" (400), "mesa" (403), "servidor" (500)
export type OutputType = CuentaDelCliente;
