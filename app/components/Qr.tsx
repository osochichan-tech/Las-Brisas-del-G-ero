import { dibujarQr } from "../helpers/codigoQr";

/** Un código QR. crispEdges: orillas sin difuminar, para que la cámara distinga bien cada cuadrito. */
export function Qr({ texto, etiqueta, className }: { texto: string; etiqueta: string; className?: string }) {
  const { lado, trazo } = dibujarQr(texto);
  return (
    <svg className={className} viewBox={`0 0 ${lado} ${lado}`} shapeRendering="crispEdges" role="img" aria-label={etiqueta}>
      <path d={trazo} fill="#22170f" />
    </svg>
  );
}
