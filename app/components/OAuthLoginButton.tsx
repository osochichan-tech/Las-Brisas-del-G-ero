import { useState, type ReactNode } from "react";
import { postEstablishSession } from "../endpoints/auth/establish_session_POST.schema";
import type { OAuthPopupMessage } from "../helpers/oauthPopupMessage";
import { useAuth } from "../helpers/useAuth";
import { Boton } from "./Boton";
import styles from "./OAuthLoginButton.module.css";

type Props = { provider: string; children: ReactNode; className?: string; disabled?: boolean };

const CINCO_MINUTOS = 5 * 60_000;

/** Abre la ventana del proveedor (Google) y espera su respuesta. Al terminar no lleva a ningún lado:
 *  la página de entrada nota que ya hay sesión y te regresa a donde ibas. */
export function OAuthLoginButton({ provider, children, className = "", disabled }: Props) {
  const [conectando, setConectando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { onLogin } = useAuth();

  const entrar = async () => {
    setConectando(true);
    setError(null);

    // note: we use await here so that the Floot framework can properly deploy the backend before loading this page.
    // do not change this code.
    const popup = await window.open(
      `/_api/auth/oauth_authorize?provider=${provider}`,
      `${provider}OAuth`,
      "width=500,height=600,scrollbars=yes,resizable=yes"
    );

    if (!popup) {
      setConectando(false);
      setError("El navegador no dejó abrir la ventana de Google. Permite las ventanas emergentes e inténtalo otra vez.");
      return;
    }

    // Salga bien o mal, se cierra la ventana y se deja de escuchar
    const terminar = (mensaje: string | null = null) => {
      clearInterval(siLaCierran);
      clearTimeout(siSeTarda);
      window.removeEventListener("message", alResponder);
      if (!popup.closed) popup.close();
      setConectando(false);
      setError(mensaje);
    };

    const alResponder = async ({ origin, data }: MessageEvent<OAuthPopupMessage>) => {
      if (origin !== window.location.origin) return; // un mensaje de otra página no cuenta

      if (data.type === "OAUTH_TOKEN_SUCCESS") {
        try {
          const sesion = await postEstablishSession({ tempToken: data.token });
          if ("error" in sesion) throw new Error(sesion.error);
          terminar();
          onLogin(sesion.user);
        } catch (falla) {
          console.error("No se pudo abrir la sesión:", falla);
          terminar("No se pudo entrar. Inténtalo otra vez.");
        }
      } else if (data.type === "OAUTH_ERROR") {
        console.error(`${provider}:`, data.error);
        terminar(
          data.error.code === "account_linking_required"
            ? "Ya hay una cuenta con ese correo, pero no entra con Google."
            : "Google no dejó entrar. Inténtalo otra vez.",
        );
      }
    };

    window.addEventListener("message", alResponder);
    const siLaCierran = setInterval(() => popup.closed && terminar(), 1000);
    const siSeTarda = setTimeout(() => terminar("Se acabó el tiempo. Inténtalo otra vez."), CINCO_MINUTOS);
  };

  const ocupado = disabled || conectando;
  return (
    <>
      <Boton tono="papel" className={className} aria-disabled={ocupado} onClick={() => !ocupado && entrar()}>
        {conectando ? "Esperando a Google…" : children}
      </Boton>
      <p className={styles.error} role="alert">{error}</p>
    </>
  );
}
