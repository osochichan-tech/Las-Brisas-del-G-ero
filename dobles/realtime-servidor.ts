// Doble de @floot/realtime (servidor): en vez de Floot, avisa a quien esté conectado al laboratorio.
import { queryChannel } from "../app/helpers/realtimeLive";
type Oyente = (canal: string, datos: unknown) => void;
const g = globalThis as unknown as { __oyentes?: Set<Oyente> };
g.__oyentes ??= new Set();
export const escuchar = (o: Oyente) => { g.__oyentes!.add(o); return () => g.__oyentes!.delete(o); };
export async function publishQuery(clave: readonly unknown[], data: unknown) {
  for (const o of g.__oyentes!) o(queryChannel(clave), { __floot: "query", data });
}
export async function invalidateQuery(clave: readonly unknown[]) {
  for (const o of g.__oyentes!) o(queryChannel(clave), { __floot: "invalidate" });
}
export async function createToken({ channels }: { channels: string[] }) { return { ok: true, token: channels.join(" "), wssEndpoint: "" } as const; }
