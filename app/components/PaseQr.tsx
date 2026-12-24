import { useEffect, useRef } from "react";
import type { Pase } from "../endpoints/admin/aparatos_POST.schema";
import { SUCURSALES } from "../helpers/comanda";
import { enDosPartes, PUESTOS, type Aparato } from "../helpers/puestos";
import { Boton } from "./Boton";
import { Papel } from "./Papel";
import styles from "./PaseQr.module.css";
import { Qr } from "./Qr";

type Props = { aparato: Aparato & { nombre: string }; pase: Pase; cerrar: () => void; className?: string };

/** El boleto para vincular un aparato: se escanea con su cámara o se teclean las letras. */
export function PaseQr({ aparato, pase, cerrar, className = "" }: Props) {
  // El boleto sale en lugar del formulario: el lector de pantalla tiene que enterarse
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), []);

  return (
    <Papel className={`${styles.pase} ${className}`}>
      <h3 ref={titulo} tabIndex={-1} className={styles.titulo}>{aparato.nombre}</h3>
      <p>{PUESTOS[aparato.puesto]} de {SUCURSALES[aparato.sucursal]}</p>
      {/* El código va después del #: esa parte de la dirección no se le manda al servidor al abrirla */}
      <Qr className={styles.qr} texto={`${location.origin}/vincular#${pase.codigo}`} etiqueta="Código QR para vincular el aparato" />
      <p className={styles.letras}>{enDosPartes(pase.codigo)}</p>
      <ol className={styles.pasos}>
        <li>Con la cámara de ese aparato apunta al código y abre el enlace.</li>
        <li>Ahí, toca “Vincular”.</li>
      </ol>
      <p>¿No tiene cámara? Abre <strong>{location.host}/vincular</strong> y teclea las ocho letras.</p>
      <p className={styles.suave}>Sirve para un solo aparato y vence en {pase.minutos} minutos.</p>
      <Boton tono="contorno" onClick={cerrar}>Cerrar</Boton>
    </Papel>
  );
}
