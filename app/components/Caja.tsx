import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { getCaja, type PagoDeHoy } from "../endpoints/admin/caja_GET.schema";
import { postCaja } from "../endpoints/admin/caja_POST.schema";
import { postTablero } from "../endpoints/admin/tablero_POST.schema";
import { bancoSchema, clabeBien, enGrupos, limpiarClabe, METODOS, porMetodo, sumar, type Banco, type Metodo } from "../helpers/cobro";
import { pesos, SUCURSALES, type Sucursal } from "../helpers/comanda";
import { diceQueNo } from "../helpers/tablero";
import type { Aviso } from "../helpers/useAviso";
import { Boton } from "./Boton";
import { Campo } from "./Campo";
import { useLiveQuery } from "./FlootRealtimeProvider";
import { Papel } from "./Papel";
import styles from "./Caja.module.css";

const CLAVE = ["admin-caja"];
type Avisar = (aviso: Aviso) => void;

const aLas = (hora: string) => new Date(hora).toLocaleTimeString("es-MX", { timeZone: "America/Mexico_City", hour: "numeric", minute: "2-digit" });

/** Lo que entró hoy en cada sucursal, para comparar al cerrar, y la cuenta a la que transfieren los clientes. */
export function Caja({ avisar, className = "" }: { avisar: Avisar; className?: string }) {
  const { data, isError } = useLiveQuery({ queryKey: CLAVE, queryFn: () => getCaja() });
  if (!data) return <p className={className}>{isError ? "No se pudo leer la caja. Revisa el internet." : "Abriendo la caja…"}</p>;

  const total = sumar(data.pagos.filter((p) => !p.quitadoPor));
  return (
    <div className={className}>
      <p className={styles.resumen}>Hoy entraron <strong>{pesos(total)}</strong> por las mesas.</p>
      <p className={styles.ayuda}>
        Al cerrar, compara: el efectivo con lo que hay en el cajón (sin el cambio con el que abriste), la tarjeta con el reporte de la terminal y las transferencias con la app del banco.
      </p>
      <div className={styles.papeles}>
        {(Object.keys(SUCURSALES) as Sucursal[]).map((sucursal) => (
          <Corte key={sucursal} sucursal={sucursal} pagos={data.pagos.filter((p) => p.sucursal === sucursal)} avisar={avisar} />
        ))}
        <Transferencias banco={data.banco} avisar={avisar} />
      </div>
    </div>
  );
}

function Corte({ sucursal, pagos, avisar }: { sucursal: Sucursal; pagos: PagoDeHoy[]; avisar: Avisar }) {
  const cuentan = pagos.filter((p) => !p.quitadoPor);
  const suma = porMetodo(cuentan);
  const metodos = (Object.keys(METODOS) as Metodo[]).filter((m) => m !== "enlinea" || suma.enlinea > 0); // esa todavía no la tienen

  const cache = useQueryClient();
  const { mutate, isPending } = useMutation({
    mutationFn: ({ id }: PagoDeHoy) => postTablero({ sucursal, accion: { tipo: "quitarPago", id } }),
    networkMode: "always", // sin internet falla y avisa, en vez de quedarse esperando
    onSuccess: (_, { mesa, monto }) => {
      avisar({ texto: `La mesa ${mesa} de ${SUCURSALES[sucursal]} debe otra vez ${pesos(monto)}. Cóbrala de nuevo en Mesas.` });
      return cache.invalidateQueries({ queryKey: CLAVE });
    },
    onError: ({ message }) => avisar({ texto: diceQueNo(message) ? message : "No se guardó. Revisa el internet." }),
  });

  return (
    <Papel aria-label={`Lo que entró hoy en ${SUCURSALES[sucursal]}`}>
      <h3 className={styles.titulo}>{SUCURSALES[sucursal]}</h3>
      <dl className={styles.sumas}>
        {metodos.map((metodo) => (
          <div key={metodo}><dt>{METODOS[metodo]}</dt> <dd>{pesos(suma[metodo])}</dd></div>
        ))}
        <div><dt>Total</dt> <dd>{pesos(sumar(cuentan))}</dd></div>
      </dl>
      {pagos.length > 0 && (
        <details className={styles.pagos}>
          <summary>{pagos.length === 1 ? "Ver el pago" : `Ver los ${pagos.length} pagos`}</summary>
          <ul>
            {pagos.map((p) => (
              <li key={p.id} data-quitado={p.quitadoPor !== null}>
                <div>
                  <span>Mesa {p.mesa}</span>
                  <small>{METODOS[p.metodo]}, {aLas(p.hora)}</small>
                  {p.metodo !== "enlinea" && <small>Cobró: {p.cobradoPor}</small>}
                  {p.quitadoPor && <small className={styles.nota}>Lo quitó: {p.quitadoPor}</small>}
                </div>
                <strong>{pesos(p.monto)}</strong>
                {!p.quitadoPor && p.metodo !== "enlinea" && (
                  <Boton tono="texto" aria-disabled={isPending} aria-label={`Quitar el pago de ${pesos(p.monto)} de la mesa ${p.mesa}`} onClick={() => !isPending && mutate(p)}>Quitar</Boton>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Papel>
  );
}

const NADA: Banco = { banco: "", clabe: "", titular: "" };

function Transferencias({ banco, avisar }: { banco: Banco | null; avisar: Avisar }) {
  const [escrito, setEscrito] = useState<Banco | null>(null); // null: no la están cambiando
  const [revisar, setRevisar] = useState(false); // los errores se dicen hasta que toca "Guardar"

  const cache = useQueryClient();
  const { mutate, isPending } = useMutation({
    mutationFn: (nuevo: Banco | null) => postCaja({ banco: nuevo }),
    networkMode: "always",
    onSuccess: async (_, nuevo) => {
      await cache.invalidateQueries({ queryKey: CLAVE });
      setEscrito(null);
      setRevisar(false);
      avisar({ texto: nuevo ? "Listo: los clientes ya pueden pagar por transferencia" : "Ya no se ofrece pagar por transferencia" });
    },
    onError: () => avisar({ texto: "No se guardó. Revisa el internet." }),
  });

  if (banco && !escrito) {
    return (
      <Papel aria-label="Para recibir transferencias">
        <h3 className={styles.titulo}>Para recibir transferencias</h3>
        <p>Esto ve el cliente si escoge pagar por transferencia.</p>
        <dl className={styles.datos}>
          <div><dt>Banco</dt> <dd>{banco.banco}</dd></div>
          <div><dt>CLABE</dt> <dd>{enGrupos(banco.clabe)}</dd></div>
          <div><dt>A nombre de</dt> <dd>{banco.titular}</dd></div>
        </dl>
        <div className={styles.pie}>
          <Boton tono="contorno" onClick={() => setEscrito(banco)}>Cambiar</Boton>
          <Boton tono="texto" aria-disabled={isPending} onClick={() => !isPending && mutate(null)}>Ya no ofrecerlo</Boton>
        </div>
      </Papel>
    );
  }

  const datos = escrito ?? NADA;
  const escribir = (campo: keyof Banco) => (e: { target: { value: string } }) => setEscrito({ ...datos, [campo]: e.target.value });
  const guardar = (evento: FormEvent) => {
    evento.preventDefault();
    const bien = bancoSchema.safeParse(datos);
    setRevisar(!bien.success);
    if (bien.success && !isPending) mutate(bien.data);
  };

  return (
    <Papel aria-label="Para recibir transferencias">
      <h3 className={styles.titulo}>Para recibir transferencias</h3>
      <p>Pon la cuenta del restaurante. Mientras no esté, a los clientes no se les ofrece transferir.</p>
      <form className={styles.formulario} onSubmit={guardar} noValidate>
        <Campo titulo="Banco" autoComplete="off" value={datos.banco} onChange={escribir("banco")} error={revisar && datos.banco.trim().length < 2 && "Falta el banco."} />
        <Campo
          titulo="CLABE, los 18 números"
          inputMode="numeric"
          autoComplete="off"
          value={datos.clabe}
          onChange={escribir("clabe")}
          error={revisar && !clabeBien(limpiarClabe(datos.clabe)) && "Revísala con la app del banco: le falta un número o hay uno que no es."}
        />
        <Campo titulo="A nombre de" autoComplete="off" value={datos.titular} onChange={escribir("titular")} error={revisar && datos.titular.trim().length < 3 && "Falta el nombre, como sale en el banco."} />
        <div className={styles.pie}>
          <Boton type="submit" aria-disabled={isPending}>Guardar</Boton>
          {banco && <Boton tono="texto" onClick={() => setEscrito(null)}>Dejarla como estaba</Boton>}
        </div>
      </form>
    </Papel>
  );
}
