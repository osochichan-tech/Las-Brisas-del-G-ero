import type { ComponentProps, ReactNode } from "react";
import { Drawer } from "vaul";
import { useMediaQuery } from "../helpers/useMediaQuery";
import { Boton } from "./Boton";
import styles from "./Hoja.module.css";

type Props = { titulo: string; abierta: boolean; cerrar: () => void; children: ReactNode; className?: string };

/** Una mesa de cerca. En el teléfono sube desde abajo y se quita jalándola; en la tableta entra por la derecha. */
export function Hoja({ titulo, abierta, cerrar, children, className = "" }: Props) {
  const ancha = useMediaQuery("(min-width: 48rem)");
  return (
    <Drawer.Root open={abierta} onOpenChange={(sigue) => !sigue && cerrar()} direction={ancha ? "right" : "bottom"}>
      <Drawer.Portal>
        <Drawer.Overlay className={styles.fondo} />
        <Drawer.Content className={`restaurante ${styles.hoja} ${className}`} aria-describedby={undefined}>
          {!ancha && <Drawer.Handle className={styles.jaladera} />}
          <div className={styles.cabeza}>
            <Drawer.Title className={styles.titulo}>{titulo}</Drawer.Title>
            <Drawer.Close asChild><Boton tono="tinta">Cerrar</Boton></Drawer.Close>
          </div>
          {children}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

/** Lo que está sobre la madera. Si no cabe, se recorre solo esto. */
export const CuerpoHoja = ({ className = "", ...resto }: ComponentProps<"div">) => <div className={`${styles.cuerpo} ${className}`} {...resto} />;

/** Los botones, siempre a la mano. */
export const PieHoja = ({ className = "", ...resto }: ComponentProps<"div">) => <div className={`${styles.pie} ${className}`} {...resto} />;
