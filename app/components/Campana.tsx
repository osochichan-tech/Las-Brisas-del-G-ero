/** El timbre de mostrador: el mismo dibujo que ve el cliente en "Llamar al mesero". */
export function Campana({ callada = false, className }: { callada?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 5.5a6.5 6.5 0 0 1 6.5 6.5v3.5H5.5V12A6.5 6.5 0 0 1 12 5.5z" />
      <path d="M3.5 18.5h17M12 5.5V3M10 3h4" />
      {callada && <path d="M4 21 20 4" />}
    </svg>
  );
}
