// =============================================================================
// /vincular — La página que abre la tableta o el teléfono que se va a vincular.
// El código lo saca el dueño en /aparatos. Si lo escanearon ya viene escrito en la
// dirección (…/vincular#k7mp2x9q); si no, se teclea.
// =============================================================================
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Boton } from "../components/Boton";
import { Centro } from "../components/Centro";
import { postVincular } from "../endpoints/aparato/vincular_POST.schema";
import { enDosPartes, limpiarPase, pantallasDe } from "../helpers/puestos";
import { useAuth } from "../helpers/useAuth";
import { APARATO_QUERY_KEY } from "../helpers/useQuien";
import styles from "./vincular.module.css";

export default function VincularPage() {
  const { hash } = useLocation();
  const navegar = useNavigate();
  const cache = useQueryClient();
  const { authState, logout } = useAuth();
  const [codigo, setCodigo] = useState(() => enDosPartes(limpiarPase(hash)).trim());
  const conCuenta = authState.type === "authenticated";

  const { mutate: vincular, isPending, error } = useMutation({
    mutationFn: () => postVincular({ pase: codigo }),
    networkMode: "always",
    onSuccess: async (aparato) => {
      if (conCuenta) await logout(); // con la cuenta abierta seguiría entrando como el dueño
      cache.setQueryData(APARATO_QUERY_KEY, { aparato });
      navegar(pantallasDe(aparato)[0], { replace: true });
    },
  });

  return (
    <Centro titulo="Vincular este aparato">
      <title>Vincular | Las Brisas del Güero</title>
      <meta name="robots" content="noindex" />
      <form
        className={styles.formulario}
        onSubmit={(evento) => {
          evento.preventDefault();
          if (!isPending) vincular();
        }}
      >
        <label htmlFor="codigo">Escribe el código que sacó el dueño</label>
        <input
          id="codigo"
          className={styles.codigo}
          value={codigo}
          onChange={(evento) => setCodigo(evento.target.value)}
          required
          maxLength={12}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <Boton type="submit" aria-disabled={isPending}>{isPending ? "Vinculando…" : "Vincular"}</Boton>
      </form>
      {/* Lo que contesta el servidor ya viene en español; lo demás es que no hubo respuesta */}
      <p className={styles.error} role="alert">{error && (error.name === "Error" ? error.message : "No se pudo vincular. Revisa el internet.")}</p>
      <p>{conCuenta ? "Aquí está abierta la cuenta del dueño. Al vincular el aparato, se cierra." : "Está en su menú, en Aparatos."}</p>
    </Centro>
  );
}
