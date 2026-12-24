import { useEffect } from "react";

/** Que el aparato no se duerma mientras esta pantalla está a la vista (Wake Lock). */
export function usePantallaEncendida() {
  useEffect(() => {
    let candado: WakeLockSentinel | undefined;

    const pedir = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        candado = await navigator.wakeLock.request("screen");
      } catch {
        // Navegador viejo o batería baja: la pantalla se duerme como siempre
      }
    };

    pedir();
    document.addEventListener("visibilitychange", pedir); // el navegador lo suelta al cambiar de pestaña
    return () => {
      document.removeEventListener("visibilitychange", pedir);
      candado?.release();
    };
  }, []);
}
