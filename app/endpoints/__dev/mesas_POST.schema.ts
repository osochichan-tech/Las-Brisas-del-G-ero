import type { Tablero } from "../../helpers/tablero";
import type { PagoDeHoy } from "../admin/caja_GET.schema";

export type OutputType = { porQueNo: string | null; tablero: Tablero; pagos: PagoDeHoy[] };
