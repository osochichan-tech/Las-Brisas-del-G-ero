import { useEffect, useRef, useState } from "react";
import { queSuena, tocar, type Toque } from "./timbre";

const CLAVE = "brisas-timbre";
const CADA_CUANTO_RECUERDA = 60_000;

let audio: AudioContext | null = null; // uno solo para toda la app: el navegador limita cuántos puede haber

/** Suena cuando llega un aviso nuevo.
 *  avisos: textos como "llamada-9" (ver queSuena), o undefined mientras carga.
 *  insistir: volver a sonar cada minuto mientras nadie los atienda. */
export function useTimbre(avisos: string[] | undefined, { insistir }: { insistir: boolean }) {
  const [apagado, setApagado] = useState(() => localStorage.getItem(CLAVE) === "apagado");
  // El navegador no deja que una página suene hasta que alguien la toca
  const [despierto, setDespierto] = useState(audio?.state === "running");

  useEffect(() => {
    const despertar = async () => {
      audio ??= new AudioContext();
      audio.onstatechange = () => setDespierto(audio?.state === "running");
      if (audio.state !== "running") await audio.resume().catch(() => {});
      setDespierto(audio.state === "running");
    };
    window.addEventListener("click", despertar);
    window.addEventListener("keydown", despertar);
    // Quien viene de otra pantalla, o acaba de vincular el aparato, ya la tocó: casi siempre basta con eso
    if (navigator.userActivation?.hasBeenActive) despertar();
    return () => {
      window.removeEventListener("click", despertar);
      window.removeEventListener("keydown", despertar);
    };
  }, []);

  const sonar = (toque: Toque) => {
    if (apagado) return;
    if (audio?.state === "running") tocar(audio, toque);
    // Solo Android, y también pide que alguien haya tocado antes la pantalla
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(toque === "llamada" ? [200, 100, 200] : 200);
  };

  const antes = useRef<string[]>(undefined);
  useEffect(() => {
    if (!avisos) return;
    const toque = queSuena(antes.current, avisos);
    antes.current = avisos;
    if (toque) sonar(toque);
  });

  // El reloj de los recordatorios no se reinicia con cada aviso nuevo: solo cuando ya no queda ninguno
  const hayPendientes = insistir && Boolean(avisos?.length);
  const recordar = useRef(() => {});
  recordar.current = () => sonar(queSuena([], avisos ?? []) ?? "nueva");
  useEffect(() => {
    if (!hayPendientes) return;
    const reloj = setInterval(() => recordar.current(), CADA_CUANTO_RECUERDA);
    return () => clearInterval(reloj);
  }, [hayPendientes]);

  const cambiar = () => {
    localStorage.setItem(CLAVE, apagado ? "prendido" : "apagado");
    setApagado(!apagado);
  };

  return { apagado, dormido: !apagado && !despierto, cambiar };
}
export type Timbre = ReturnType<typeof useTimbre>;
