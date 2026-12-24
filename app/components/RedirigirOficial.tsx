import { useEffect } from "react";
import styles from "./RedirigirOficial.module.css";

// La página OFICIAL del restaurante vive en Cloudflare. Esta app de Floot se
// publica solo para que funcione el asistente (/_api/asistente), así que sus
// páginas mandan a la oficial y le piden a Google que no las muestre.
// Las páginas originales siguen en su archivo (HomePage, CartaPage), sin borrar.
export const SITIO_OFICIAL = "https://las-brisas-del-g-ero.pages.dev";

export function RedirigirOficial({ ruta, className }: { ruta: string; className?: string }) {
  const destino = `${SITIO_OFICIAL}${ruta}`;

  useEffect(() => {
    try {
      // replace: así el botón "atrás" no regresa a esta página vacía.
      // En la vista previa de Floot no se permite salir a otro sitio (lanza
      // un error); ahí solo se muestra el enlace de abajo.
      window.location.replace(destino);
    } catch {
      /* vista previa: se queda el enlace */
    }
  }, [destino]);

  return (
    <main className={`${styles.pagina} ${className ?? ""}`}>
      <meta name="robots" content="noindex" />
      <link rel="canonical" href={destino} />
      <p>
        Te llevamos a la página de Las Brisas del Güero… <a href={destino}>Abrir ahora</a>
      </p>
    </main>
  );
}

