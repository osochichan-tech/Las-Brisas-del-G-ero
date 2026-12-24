// =============================================================================
// timbre — Los sonidos de las pantallas del restaurante.
//
// No son archivos de audio: el navegador los "toca" en el momento (Web Audio),
// así no hay nada que descargar. Suenan como el timbre de un mostrador.
// =============================================================================

// Lo más urgente, primero: quien llama está esperando y lo que está listo se enfría
const TIPOS = ["llamada", "cuenta", "lista", "nueva"] as const;
export type Toque = (typeof TIPOS)[number];

/** Qué debe sonar al pasar de unos avisos a otros (son textos como "llamada-9"). Al abrir la pantalla, nada. */
export function queSuena(antes: string[] | undefined, ahora: string[]): Toque | null {
  if (!antes) return null;
  const nuevos = ahora.filter((aviso) => !antes.includes(aviso));
  return TIPOS.find((tipo) => nuevos.some((aviso) => aviso.startsWith(tipo))) ?? null;
}

// Cada aviso suena distinto: se sabe qué pasó sin voltear a la pantalla.
// Son [nota en hertz, segundo en que suena].
const TOQUES: Record<Toque, [number, number][]> = {
  llamada: [[1320, 0], [1320, 0.16], [1320, 0.32]], // tin-tin-tin
  cuenta: [[1568, 0], [2093, 0.09]], // clin-clin, como la caja registradora
  lista: [[880, 0], [1175, 0.2]], // sube: ya está
  nueva: [[988, 0]], // un golpe
};

// Un golpe de campana son varios tonos a la vez. El grave dura más y los agudos se
// apagan primero: eso es lo que hace que suene a metal y no a videojuego.
const PARCIALES = [
  { veces: 1, fuerza: 0.5, dura: 1.6 },
  { veces: 2.76, fuerza: 0.25, dura: 0.8 },
  { veces: 5.4, fuerza: 0.12, dura: 0.35 },
];

export function tocar(audio: AudioContext, toque: Toque) {
  for (const [nota, en] of TOQUES[toque]) {
    const inicio = audio.currentTime + en;
    for (const { veces, fuerza, dura } of PARCIALES) {
      const tono = audio.createOscillator();
      const volumen = audio.createGain();
      tono.frequency.value = nota * veces;
      volumen.gain.setValueAtTime(fuerza, inicio);
      volumen.gain.exponentialRampToValueAtTime(0.001, inicio + dura);
      tono.connect(volumen).connect(audio.destination);
      tono.start(inicio);
      tono.stop(inicio + dura);
    }
  }
}
