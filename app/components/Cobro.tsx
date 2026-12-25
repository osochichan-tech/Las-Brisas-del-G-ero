import { useEffect, useState } from "react";
import { billetes, DE_MANO, juntar, METODOS, tocaA, type DeMano } from "../helpers/cobro";
import { pesos } from "../helpers/comanda";
import type { Accion, Mesa } from "../helpers/tablero";
import type { Aviso } from "../helpers/useAviso";
import { Boton } from "./Boton";
import { Campo } from "./Campo";
import { Platillo } from "./Comanda";
import { Escoger } from "./Escoger";
import { CuerpoHoja, PieHoja } from "./Hoja";
import { Papel } from "./Papel";
import { Sello } from "./Sello";
import styles from "./Cobro.module.css";

const FORMAS = DE_MANO.map((valor) => ({ valor, texto: METODOS[valor] }));

type Entre = number | "otra"; // entre cuántos se reparte lo que falta. "otra": esta persona dice cuánto da
const ENTRE: { valor: Entre; texto: string }[] = [
  ...[2, 3, 4, 5, 6].map((n) => ({ valor: n, texto: String(n) })),
  { valor: "otra", texto: "Otra cantidad" },
];

// A la caja entra lo mismo pague con el billete que pague: esto es nada más para saber cuánto regresarle
type Billete = { con: number | "otro"; escrito: string };

type Props = {
  mesa: Mesa;
  hacer: (accion: Accion) => void;
  avisar: (aviso: Aviso) => void;
  cerrar: () => void;
  className?: string;
};

/** Cobrar una mesa: cómo pagó, con cuánto y cuánto cambio lleva. Va dentro de una Hoja, y es igual para el mesero que para la barra. */
export function Cobro({ mesa: { numero, total, falta, pagos, cuenta, comandas }, hacer, avisar, cerrar, className = "" }: Props) {
  const [metodo, setMetodo] = useState<DeMano>(() => DE_MANO.find((m) => m === cuenta?.como) ?? "efectivo"); // si ya lo dijo, así aparece
  const [entre, setEntre] = useState<Entre>(1);
  const [escrito, setEscrito] = useState(""); // la otra cantidad
  const [billete, setBillete] = useState<Billete & { para: number }>(); // con cuánto paga, si lo escogieron aquí
  const [anotado, setAnotado] = useState(0); // lo que se acaba de anotar

  // El botón lo dice un momento, y mientras tanto un doble toque no anota a la siguiente persona
  useEffect(() => {
    if (!anotado) return;
    const reloj = setTimeout(() => setAnotado(0), 1200);
    return () => clearTimeout(reloj);
  }, [anotado]);

  const monto = entre === "otra" ? Number(escrito) : tocaA(falta, entre);
  const montoBien = monto > 0 && monto <= falta;

  // Lo que dijo el cliente en su teléfono sirve si paga todo junto
  const dijo = monto === total ? (cuenta?.con ?? null) : null;
  // El billete vale para lo que se estaba cobrando: si eso cambia, se vuelve a preguntar
  const paga: Billete = billete?.para === monto ? billete : { con: dijo && dijo > monto ? dijo : monto, escrito: "" };
  const da = paga.con === "otro" ? Number(paga.escrito) : paga.con;
  const sePuede = montoBien && (metodo !== "efectivo" || da >= monto);

  const pagar = () => {
    if (!sePuede || anotado) return;
    const id = crypto.randomUUID();
    hacer({ tipo: "pagar", id, mesa: numero, metodo, monto });
    if (monto === falta) {
      cerrar();
      avisar({ texto: `Mesa ${numero} pagó ${pesos(total)}`, boton: "Deshacer", alTocar: () => hacer({ tipo: "quitarPago", id }) });
      return;
    }
    setAnotado(monto);
    setEscrito("");
    if (entre !== "otra") setEntre(entre - 1); // ya es uno menos
  };

  if (falta === 0) {
    return (
      <CuerpoHoja className={className}>
        <Papel><Sello tono="lleno" className={styles.pagada}>Pagada</Sello></Papel>
      </CuerpoHoja>
    );
  }

  return (
    <>
      <CuerpoHoja className={className}>
        <Papel className={styles.papel}>
          <div>
            <p className={styles.grande} role="status">
              <span>{falta < 0 ? "Dieron de más" : pagos.length ? "Falta" : "Por cobrar"}</span> <span>{pesos(Math.abs(falta))}</span>
            </p>
            {pagos.length > 0 && (
              <ul className={`${styles.lista} ${styles.dados}`} aria-label="Lo que ya dieron">
                {pagos.map(({ id, metodo, monto }) => (
                  <li key={id}>
                    <span>{METODOS[metodo]}</span> <strong>{pesos(monto)}</strong>
                    {metodo !== "enlinea" && <Boton tono="texto" aria-label={`Quitar ${pesos(monto)}`} onClick={() => hacer({ tipo: "quitarPago", id })}>Quitar</Boton>}
                  </li>
                ))}
              </ul>
            )}
            <details>
              <summary>Ver lo que pidieron</summary>
              <ul className={styles.lista}>
                {juntar(comandas.filter((c) => !c.pagada).flatMap((c) => c.lineas)).map((linea) => (
                  <li key={`${linea.name} ${linea.size} ${linea.price}`}>
                    <strong>{linea.qty}</strong> <Platillo {...linea} /> <strong>{pesos(linea.price * linea.qty)}</strong>
                  </li>
                ))}
              </ul>
            </details>
          </div>

          {falta < 0 ? (
            <p>Al corregir la comanda, la cuenta bajó. Regrésales {pesos(-falta)}, quita el pago y anótalo con la cantidad correcta.</p>
          ) : (
            <>
              {entre !== 1 && <Escoger titulo={pagos.length ? "¿Entre cuántos lo que falta?" : "¿Entre cuántos?"} opciones={ENTRE} valor={entre} alEscoger={setEntre} />}
              {entre === "otra" && <CampoPesos titulo="¿Cuánto da esta persona?" valor={escrito} alEscribir={setEscrito} />}
              {typeof entre === "number" && entre > 1 && <p className={styles.grande}><span>A cada quien</span> <span>{pesos(monto)}</span></p>}

              <Escoger titulo="¿Cómo pagó?" opciones={FORMAS} valor={metodo} alEscoger={setMetodo} />

              {metodo === "efectivo" && montoBien && (
                <>
                  <Escoger
                    titulo="¿Con cuánto?"
                    opciones={[monto, ...billetes(monto, dijo), "otro" as const].map((valor) => ({ valor, texto: valor === "otro" ? "Otro" : valor === monto ? "Justo" : pesos(valor) }))}
                    valor={paga.con}
                    alEscoger={(con) => setBillete({ con, escrito: "", para: monto })}
                  />
                  {paga.con === "otro" && <CampoPesos titulo="¿Cuánto te dio?" valor={paga.escrito} alEscribir={(escrito) => setBillete({ con: "otro", escrito, para: monto })} />}
                  {da > 0 && (
                    <p className={`${styles.grande} ${styles.cambio}`}>
                      <span>{da < monto ? "Le falta" : "Cambio"}</span> <span>{pesos(Math.abs(da - monto))}</span>
                    </p>
                  )}
                </>
              )}
              {metodo === "terminal" && <p>Cóbrale{montoBien && ` ${pesos(monto)}`} en la terminal y espera a que diga «aprobada».</p>}
              {metodo === "transferencia" && <p>Revisa en la app del banco que ya llegaron{montoBien && ` los ${pesos(monto)}`}. Con una captura no basta: se puede editar.</p>}
            </>
          )}
        </Papel>
      </CuerpoHoja>

      {falta > 0 && (
        <PieHoja>
          <Boton tono={anotado ? "azul" : "rojo"} aria-disabled={!sePuede} onClick={pagar}>
            {anotado ? `Anotado: ${pesos(anotado)}` : `Ya pagó ${montoBien ? pesos(monto) : ""}`}
          </Boton>
          <Boton tono="contorno" onClick={() => setEntre(entre === 1 ? 2 : 1)}>{entre === 1 ? "Pagan entre varios" : "Pagan todo junto"}</Boton>
        </PieHoja>
      )}
    </>
  );
}

/** Solo números. En el teléfono abre el teclado de números. */
const CampoPesos = ({ titulo, valor, alEscribir }: { titulo: string; valor: string; alEscribir: (valor: string) => void }) => (
  <Campo titulo={titulo} inputMode="numeric" autoComplete="off" autoFocus value={valor} onChange={(e) => alEscribir(e.target.value.replace(/\D/g, "").slice(0, 5))} />
);
