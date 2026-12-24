import { useQuery } from "@tanstack/react-query";
import { getAparato } from "../endpoints/aparato/sesion_GET.schema";
import type { Quien } from "./puestos";
import { useAuth } from "./useAuth";

export const APARATO_QUERY_KEY = ["aparato"] as const;

/** Quién usa esta pantalla: el dueño con su cuenta, o un aparato vinculado.
 *  null: nadie. undefined: todavía no se sabe. */
export function useQuien(): Quien | null | undefined {
  const { authState } = useAuth();
  const { data } = useQuery({
    queryKey: APARATO_QUERY_KEY,
    queryFn: () => getAparato(),
    staleTime: Infinity,
    retry: true, // si falla es por el internet: se sigue intentando, en vez de sacar a la tableta
  });

  if (authState.type === "authenticated" && authState.user.role === "admin") return "dueño";
  if (data?.aparato) return data.aparato;
  return data && authState.type !== "loading" ? null : undefined;
}
