// Doble del conector en vivo de Floot. useLiveQuery es copia del original (líneas 393-432); lo que cambia es el cable: SSE en vez de WebSocket.
import React, { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient, type QueryKey, type UseQueryOptions, type UseQueryResult } from "@tanstack/react-query";
import superjson from "superjson";
import { channels } from "../../app/helpers/realtimeChannels";
import { createThrottle } from "../../app/helpers/realtimeLive";
type Estado = "connecting" | "connected" | "disconnected";
type Cable = { estado: Estado; oir: (canal: string, f: (m: any) => void) => () => void; alVolver: (f: () => void) => () => void };
const Ctx = createContext<Cable | null>(null);
export function FlootRealtimeProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>("connecting");
  const oyentes = useRef(new Map<string, Set<(m: any) => void>>());
  const vueltas = useRef(new Set<() => void>());
  useEffect(() => {
    let yaHubo = false; let fuente: EventSource; let reloj: any;
    const abrir = () => {
      setEstado("connecting"); fuente = new EventSource("/__vivo");
      fuente.onopen = () => { setEstado("connected"); if (yaHubo) vueltas.current.forEach((f) => f()); yaHubo = true; };
      fuente.onerror = () => { setEstado("disconnected"); fuente.close(); reloj = setTimeout(abrir, 400); };
      fuente.onmessage = (e) => { const { canal, datos } = superjson.parse<any>(e.data); oyentes.current.get(canal)?.forEach((f) => f(datos)); };
    };
    abrir();
    return () => { clearTimeout(reloj); fuente.close(); };
  }, []);
  const cable: Cable = {
    estado,
    oir: (canal, f) => { const m = oyentes.current; if (!m.has(canal)) m.set(canal, new Set()); m.get(canal)!.add(f); return () => m.get(canal)!.delete(f); },
    alVolver: (f) => { vueltas.current.add(f); return () => vueltas.current.delete(f); },
  };
  return <Ctx.Provider value={cable}>{children}</Ctx.Provider>;
}
export const useRealtimeConnectionStatus = () => useContext(Ctx)!.estado;
function useRealtimeChannel(canal: string, f: (m: any) => void) {
  const cable = useContext(Ctx)!; const ref = useRef(f); ref.current = f;
  useEffect(() => cable.oir(canal, (m) => ref.current(m)), [canal]);
}
export function useLiveQuery<TData = unknown>(
  opts: { queryKey: readonly unknown[]; queryFn: () => Promise<TData>; refetchThrottleMs?: number } & Omit<UseQueryOptions<TData, Error, TData>, "queryKey" | "queryFn">,
): UseQueryResult<TData, Error> {
  const { queryKey, queryFn, refetchThrottleMs = 1000, ...rest } = opts;
  const qc = useQueryClient();
  const channel = channels.query(queryKey);
  const query = useQuery<TData, Error, TData>({ queryKey: queryKey as QueryKey, queryFn, staleTime: Infinity, refetchOnMount: "always", ...rest });
  const keyRef = useRef(queryKey);
  keyRef.current = queryKey;
  const throttle = React.useMemo(() => createThrottle(() => { void qc.invalidateQueries({ queryKey: keyRef.current as QueryKey, exact: true }); }, refetchThrottleMs), [qc, channel, refetchThrottleMs]);
  useEffect(() => () => throttle.cancel(), [throttle]);
  useRealtimeChannel(channel, (msg: any) => {
    if (!msg || typeof msg !== "object") return;
    if (msg.__floot === "query") {
      void qc.cancelQueries({ queryKey: keyRef.current as QueryKey, exact: true });
      qc.setQueryData<TData>(keyRef.current as QueryKey, msg.data as TData);
    } else if (msg.__floot === "invalidate") throttle.trigger();
  });
  const cable = useContext(Ctx)!;
  useEffect(() => cable.alVolver(() => void qc.invalidateQueries({ queryKey: keyRef.current as QueryKey })), [channel]);
  return query;
}
