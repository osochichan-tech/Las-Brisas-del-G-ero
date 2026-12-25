import { onlineManager } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Link } from "react-router";
import { SUCURSALES, type Sucursal } from "../helpers/comanda";
import { PANTALLAS, pantallasDe, type Pantalla } from "../helpers/puestos";
import { useAuth } from "../helpers/useAuth";
import { useQuien } from "../helpers/useQuien";
import type { Timbre } from "../helpers/useTimbre";
import { Campana } from "./Campana";
import { useRealtimeConnectionStatus } from "./FlootRealtimeProvider";
import { Logo } from "./Logo";
import styles from "./BarraRestaurante.module.css";

// Quien atiende las mesas también prepara en la barra: entre estas dos va y viene todo el día
const DE_IDA_Y_VUELTA: Partial<Record<Pantalla, Pantalla>> = { "/mesas": "/barra", "/barra": "/mesas" };

type Props = {
  pantalla: Pantalla;
  sucursal?: Sucursal; // el panel es de las dos
  cambiarSucursal?: () => void;
  timbre?: Timbre;
  className?: string;
};

/** La barra de arriba: en qué pantalla y sucursal estás, el timbre y el menú. */
export function BarraRestaurante({ pantalla, sucursal, cambiarSucursal, timbre, className = "" }: Props) {
  const { logout } = useAuth();
  const quien = useQuien();
  const pantallas = quien ? pantallasDe(quien) : [];
  const otra = DE_IDA_Y_VUELTA[pantalla];

  // Dos señales: la conexión en vivo puede tardar minutos en notar que se cayó el WiFi; el navegador lo sabe al instante
  const enVivo = useRealtimeConnectionStatus() === "connected";
  const hayInternet = useSyncExternalStore(onlineManager.subscribe, () => onlineManager.isOnline());
  const conectada = enVivo && hayInternet;

  // Un corte de un segundo no es noticia: solo se avisa si dura
  const [cortada, setCortada] = useState(false);
  useEffect(() => {
    const reloj = setTimeout(() => setCortada(!conectada), conectada ? 0 : 3000);
    return () => clearTimeout(reloj);
  }, [conectada]);

  return (
    <header className={`${styles.barra} ${className}`}>
      <Logo className={styles.logo} />
      <h1 className={styles.titulo}>{PANTALLAS[pantalla]} {sucursal && <span>de {SUCURSALES[sucursal]}</span>}</h1>

      {/* En el teléfono no cabe, y tampoco hace falta: Mesas ya trae lo de la barra */}
      {otra && pantallas.includes(otra) && <Link to={otra} className={`${styles.boton} ${styles.otra}`}>{PANTALLAS[otra]}</Link>}

      {timbre && (
        <button type="button" className={styles.boton} onClick={timbre.cambiar}>
          <Campana callada={timbre.apagado} className={styles.campana} />
          <span className={styles.letrero}>Timbre {timbre.apagado ? "apagado" : "prendido"}</span>
        </button>
      )}

      {/* La tableta de la cocina no tiene a dónde ir: sin menú, nadie se sale por accidente */}
      {pantallas.length > 1 && (
        <>
          {/* popover: el navegador ya sabe abrir y cerrar menús (tocar afuera, tecla Esc) sin ninguna librería */}
          <button type="button" className={styles.boton} popoverTarget="menu-restaurante">Menú</button>
          <nav id="menu-restaurante" popover="auto" className={styles.menu} aria-label="Pantallas del restaurante">
            {pantallas.map((ruta) => (
              <Link key={ruta} to={ruta} aria-current={ruta === pantalla ? "page" : undefined}>{PANTALLAS[ruta]}</Link>
            ))}
            {quien === "dueño" && (
              <>
                <hr />
                {cambiarSucursal && <button type="button" onClick={cambiarSucursal}>Cambiar de sucursal</button>}
                <button type="button" onClick={logout}>Salir</button>
              </>
            )}
          </nav>
        </>
      )}

      <p className={styles.franja} role="status">
        {cortada
          ? "Sin conexión: no llegan pedidos nuevos. Revisa el internet. No cierres esta pantalla: puede haber algo sin guardar."
          : timbre?.dormido && "Toca la pantalla una vez: el navegador no deja sonar el timbre hasta entonces."}
      </p>
    </header>
  );
}
