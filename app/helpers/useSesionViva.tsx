import { useQuery } from "@tanstack/react-query";
import { getSession } from "../endpoints/auth/session_GET.schema";

const CADA_CUANTO = 6 * 60 * 60_000; // 6 horas

/** La sesión vence al día, y se renueva cada vez que la página pregunta por ella. Una tableta
 *  que nunca se apaga no volvería a preguntar, y amanecería pidiendo entrar otra vez.
 *  Si una pregunta falla (se fue el internet) no pasa nada: a la siguiente. */
export function useSesionViva(hayQueCuidarla: boolean) {
  useQuery({
    queryKey: ["sesion-viva"],
    queryFn: () => getSession(),
    enabled: hayQueCuidarla,
    staleTime: Infinity,
    refetchInterval: CADA_CUANTO,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: "always", // al prender la pantalla en la mañana
  });
}
