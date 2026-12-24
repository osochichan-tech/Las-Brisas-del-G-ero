// =============================================================================
// /mesas/qr — Cuántas mesas hay y el código QR de cada una, para imprimir y recortar.
// =============================================================================
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { BarraAviso } from "../components/BarraAviso";
import { BarraRestaurante } from "../components/BarraRestaurante";
import { Boton } from "../components/Boton";
import { EnSucursal } from "../components/Restaurante";
import { TarjetaQr } from "../components/TarjetaQr";
import { MAX_MESAS, postCodigos } from "../endpoints/admin/codigos_POST.schema";
import { SUCURSALES, type Sucursal } from "../helpers/comanda";
import { useAviso } from "../helpers/useAviso";
import { useMesas } from "../helpers/useMesas";
import styles from "./mesas.qr.module.css";

export default function CodigosPage() {
  return (
    <EnSucursal>
      {(sucursal, cambiarSucursal) => <Codigos sucursal={sucursal} cambiarSucursal={cambiarSucursal} />}
    </EnSucursal>
  );
}

function Codigos({ sucursal, cambiarSucursal }: { sucursal: Sucursal; cambiarSucursal?: () => void }) {
  const cache = useQueryClient();
  const { aviso, avisar, quitar } = useAviso();
  const { tablero, fallo, reintentar } = useMesas(sucursal);
  const { mutate: guardar, isPending } = useMutation({
    mutationFn: (cambio: { cuantas: number } | { numero: number }) => postCodigos({ sucursal, ...cambio }),
    onSuccess: (nuevo) => cache.setQueryData(["tablero", sucursal], nuevo),
    onError: () => avisar({ texto: "No se guardó. Revisa el internet." }),
  });
  const [porCambiar, setPorCambiar] = useState<number | null>(null);

  const mesas = tablero?.mesas ?? [];

  return (
    <>
      <title>{`Códigos QR de ${SUCURSALES[sucursal]}`}</title>
      <meta name="robots" content="noindex" />
      <BarraRestaurante pantalla="/mesas/qr" sucursal={sucursal} cambiarSucursal={cambiarSucursal} />

      <main className={styles.pagina}>
        {!tablero && !fallo && <p>Cargando las mesas…</p>}
        {fallo && (
          <div className={styles.controles}>
            <p>No se pudieron leer las mesas. Revisa el internet.</p>
            <Boton onClick={reintentar}>Intentar de nuevo</Boton>
          </div>
        )}

        {tablero && (
          <form
            className={styles.controles}
            onSubmit={(evento) => {
              evento.preventDefault();
              const cuantas = Number(new FormData(evento.currentTarget).get("cuantas"));
              guardar({ cuantas }, { onSuccess: () => avisar({ texto: `Listo: ${cuantas} mesas en ${SUCURSALES[sucursal]}` }) });
            }}
          >
            <label htmlFor="cuantas">¿Cuántas mesas hay en {SUCURSALES[sucursal]}?</label>
            {/* key: al guardar, el campo se vuelve a llenar con lo que quedó */}
            <input key={mesas.length} id="cuantas" name="cuantas" type="number" inputMode="numeric" min={1} max={MAX_MESAS} required defaultValue={mesas.length || undefined} />
            <Boton type="submit" tono="contorno" aria-disabled={isPending}>Guardar</Boton>
            {mesas.length > 0 && <Boton onClick={() => window.print()}>Imprimir los {mesas.length} códigos</Boton>}
            <p>
              {mesas.length > 0
                ? "Salen 4 por hoja tamaño carta. Las mesas que ya tenían código conservan el suyo."
                : "Al guardar salen aquí sus códigos, listos para imprimir."}
            </p>
          </form>
        )}

        <ul className={styles.hojas}>
          {mesas.map((mesa) => (
            <li key={mesa.numero}>
              <TarjetaQr sucursal={sucursal} mesa={mesa} />
              <div className={styles.cambiar}>
                {porCambiar === mesa.numero ? (
                  <>
                    <p>El código impreso de esta mesa dejará de servir.</p>
                    <Boton
                      onClick={() => {
                        guardar({ numero: mesa.numero }, { onSuccess: () => avisar({ texto: `Mesa ${mesa.numero}: código nuevo. Imprímelo otra vez.` }) });
                        setPorCambiar(null);
                      }}
                    >
                      Cambiarlo
                    </Boton>
                    <Boton tono="contorno" onClick={() => setPorCambiar(null)}>Dejarlo</Boton>
                  </>
                ) : (
                  <Boton tono="texto" aria-label={`Cambiar código de la mesa ${mesa.numero}`} onClick={() => setPorCambiar(mesa.numero)}>Cambiar código</Boton>
                )}
              </div>
            </li>
          ))}
        </ul>
      </main>
      <BarraAviso aviso={aviso} quitar={quitar} />
    </>
  );
}
