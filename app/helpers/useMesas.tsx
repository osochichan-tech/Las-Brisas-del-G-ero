// =============================================================================
// useMesas — Las mesas y comandas de una sucursal, en vivo.
//
// Responde al instante sin inventar nada: `data` siempre es lo que dice el
// SERVIDOR, y encima se vuelven a aplicar los toques que todavía van en camino.
// Si uno falla, basta con dejar de aplicarlo: no hay nada que deshacer.
// =============================================================================
import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query";
import { useLiveQuery } from "../components/FlootRealtimeProvider";
import { getTablero } from "../endpoints/admin/tablero_GET.schema";
import { postTablero } from "../endpoints/admin/tablero_POST.schema";
import type { Sucursal } from "./comanda";
import { aplicar, elMasNuevo, type Accion, type Tablero } from "./tablero";
import { AUTH_QUERY_KEY } from "./useAuth";
import { APARATO_QUERY_KEY } from "./useQuien";

const SIN_SESION = "Inicia sesión"; // lo que contesta requireAdmin

export function useMesas(sucursal: Sucursal, alFallar?: (accion: Accion) => void) {
  const cache = useQueryClient();
  const clave = ["tablero", sucursal];

  // Si la sesión venció, o el dueño quitó este aparato, se vuelve a preguntar quién es: la ruta protegida manda a entrar
  const revisarSesion = ({ message }: Error) => {
    if (message !== SIN_SESION) return;
    cache.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
    cache.invalidateQueries({ queryKey: APARATO_QUERY_KEY });
  };

  const { data, dataUpdatedAt, isError, refetch } = useLiveQuery({
    queryKey: clave,
    queryFn: () =>
      getTablero(sucursal).catch((error: Error) => {
        revisarSesion(error);
        throw error;
      }),
    // Todo lo que llega pasa por aquí: lo que se pide, los avisos en vivo y las respuestas de abajo
    structuralSharing: (antes, ahora) => elMasNuevo(antes as Tablero | undefined, ahora as Tablero),
    // Al prender la pantalla del teléfono o al volver el internet se lee de nuevo: pudo pasar algo mientras tanto
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
  });

  // Cuánto va atrasado o adelantado el reloj de este aparato (ver useAhora)
  const desfase = data ? Date.parse(data.leido) - dataUpdatedAt : 0;

  const { mutate: hacer } = useMutation({
    mutationKey: clave,
    mutationFn: (accion: Accion) => postTablero({ sucursal, accion }),
    scope: { id: "tablero" }, // de una en una y en orden: "Deshacer" nunca llega antes que lo que deshace
    retry: (veces, error) => veces < 2 && error.message !== SIN_SESION,
    onSuccess: (tablero) => cache.setQueryData(clave, tablero),
    onError: (error, accion) => {
      revisarSesion(error);
      alFallar?.(accion);
    },
  });

  const enCamino = useMutationState({
    filters: { mutationKey: clave, status: "pending" },
    select: ({ state }) => ({ accion: state.variables as Accion, hora: new Date(state.submittedAt + desfase).toISOString() }),
  });

  return {
    tablero: data && enCamino.reduce((tablero, { accion, hora }) => aplicar(tablero, accion, hora), data),
    desfase,
    fallo: isError && !data,
    reintentar: () => refetch(),
    hacer,
  };
}
