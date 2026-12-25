import { juntar, queLlevar, sumar } from "../helpers/cobro";
import { pesos } from "../helpers/comanda";
import { haceCuanto, type Mesa } from "../helpers/tablero";
import { Boton } from "./Boton";
import { Comanda } from "./Comanda";
import styles from "./Cuenta.module.css";

type Props = {
  mesa: Mesa;
  ahora: number;
  alCobrar: () => void;
  alAtender?: () => void; // si nadie la ha visto
  className?: string;
};

/** La cuenta de una mesa como llega a la barra: con todo lo que pidieron, para no volver a escribirlo de memoria. */
export function Cuenta({ mesa: { numero, comandas, total, pagos, falta, cuenta }, ahora, alCobrar, alAtender, className }: Props) {
  const lleva = cuenta && queLlevar(cuenta, falta);
  return (
    <Comanda
      titulo={`Mesa ${numero}`}
      comanda={{ lineas: juntar(comandas.filter((c) => !c.pagada).flatMap((c) => c.lineas)), total }}
      hora={cuenta ? `Pidió la cuenta ${haceCuanto(cuenta.desde, ahora)}` : "Pagan entre varios"}
      precios
      className={className}
    >
      {pagos.length > 0 && <p className={styles.dice}>Ya dieron {pesos(sumar(pagos))}, {falta > 0 ? `faltan ${pesos(falta)}` : `sobran ${pesos(-falta)}`}</p>}
      {lleva && <p className={styles.dice}>{lleva}</p>}
      <Boton className={styles.cobrar} onClick={alCobrar}>{falta > 0 ? `Cobrar ${pesos(falta)}` : `Regresarles ${pesos(-falta)}`}</Boton>
      {alAtender && <Boton tono="contorno" onClick={alAtender}>Ya voy</Boton>}
    </Comanda>
  );
}
