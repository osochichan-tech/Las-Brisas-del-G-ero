// =============================================================================
// /aparatos — Las tabletas y teléfonos del restaurante: aquí el dueño saca el
// código para vincular uno más, y quita los que ya no deben entrar.
// =============================================================================
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BarraAviso } from "../components/BarraAviso";
import { BarraRestaurante } from "../components/BarraRestaurante";
import { Boton } from "../components/Boton";
import { Cinta } from "../components/Cinta";
import { useLiveQuery } from "../components/FlootRealtimeProvider";
import { Papel } from "../components/Papel";
import { PaseQr } from "../components/PaseQr";
import { EnSucursal } from "../components/Restaurante";
import { Vacio } from "../components/Vacio";
import { getAparatos } from "../endpoints/admin/aparatos_GET.schema";
import { postAparatos, type Pase } from "../endpoints/admin/aparatos_POST.schema";
import { SUCURSALES, type Sucursal } from "../helpers/comanda";
import { PUESTOS, type Aparato, type Puesto } from "../helpers/puestos";
import { useAviso } from "../helpers/useAviso";
import styles from "./aparatos.module.css";

const QUE_HACE: Record<Puesto, string> = {
  mesero: "Para traer en la mano: lo que piden las mesas, lo que falta preparar en la barra y cobrar.",
  cocina: "Ve nada más lo que sale de la cocina.",
  barra: "Para dejar en la barra: hace lo mismo que el mesero, con las comandas en grande.",
};

const cuando = (hora: string) =>
  new Date(hora).toLocaleString("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });

export default function AparatosPage() {
  return (
    <EnSucursal>
      {(sucursal, cambiarSucursal) => <Aparatos key={sucursal} sucursal={sucursal} cambiarSucursal={cambiarSucursal} />}
    </EnSucursal>
  );
}

type Nuevo = { puesto: Puesto; nombre: string };

function Aparatos({ sucursal, cambiarSucursal }: { sucursal: Sucursal; cambiarSucursal?: () => void }) {
  const { aviso, avisar, quitar } = useAviso();
  const { data: aparatos, isError } = useLiveQuery({ queryKey: ["aparatos", sucursal], queryFn: () => getAparatos(sucursal) });
  const { mutate: guardar, isPending } = useMutation({
    mutationFn: (cambio: Nuevo | { quitar: number }) => postAparatos({ sucursal, ...cambio }),
    networkMode: "always", // sin internet falla y avisa; si no, se quedaría esperando sin decir nada
    onError: () => avisar({ texto: "No se guardó. Revisa el internet." }),
  });

  const [boleto, setBoleto] = useState<{ pase: Pase; aparato: Aparato & { nombre: string } } | null>(null);
  const [porQuitar, setPorQuitar] = useState<number | null>(null);

  // El boleto se quita solo: cuando el otro aparato lo usó (la lista llega en vivo) o cuando venció
  const yaEntro = boleto !== null && aparatos?.some((a) => a.id === boleto.pase.id);
  useEffect(() => {
    if (!boleto) return;
    const terminar = (texto: string) => {
      setBoleto(null);
      avisar({ texto });
    };
    if (yaEntro) return terminar(`${boleto.aparato.nombre}: ya quedó vinculado`);
    const reloj = setTimeout(() => terminar("El código venció. Saca otro."), boleto.pase.minutos * 60_000);
    return () => clearTimeout(reloj);
  }, [boleto, yaEntro, avisar]);

  const sacarCodigo = (datos: FormData) => {
    const nuevo = { puesto: datos.get("puesto") as Puesto, nombre: String(datos.get("nombre")).trim() };
    if (!isPending) guardar(nuevo, { onSuccess: ({ pase }) => pase && setBoleto({ pase, aparato: { ...nuevo, sucursal } }) });
  };

  return (
    <>
      <title>{`Aparatos de ${SUCURSALES[sucursal]}`}</title>
      <meta name="robots" content="noindex" />
      <BarraRestaurante pantalla="/aparatos" sucursal={sucursal} cambiarSucursal={cambiarSucursal} />

      <main className={styles.pagina}>
        <section aria-labelledby="vincular">
          <Cinta id="vincular">Vincular otro</Cinta>
          {boleto ? (
            <PaseQr {...boleto} cerrar={() => setBoleto(null)} />
          ) : (
            <form
              className={styles.nuevo}
              onSubmit={(evento) => {
                evento.preventDefault();
                sacarCodigo(new FormData(evento.currentTarget));
              }}
            >
              <p>Cada quien entra a lo suyo desde su propio teléfono o tableta, sin usar tu cuenta.</p>
              <fieldset className={styles.puestos}>
                <legend>¿Para quién es?</legend>
                {Object.entries(PUESTOS).map(([clave, nombre]) => (
                  <label key={clave} className={styles.puesto}>
                    <input type="radio" name="puesto" value={clave} defaultChecked={clave === "mesero"} />
                    <span><strong>{nombre}</strong> {QUE_HACE[clave as Puesto]}</span>
                  </label>
                ))}
              </fieldset>
              <label className={styles.nombre}>
                ¿Cómo le dicen a ese aparato?
                <input name="nombre" required maxLength={40} autoComplete="off" aria-describedby="ejemplo" />
              </label>
              <p id="ejemplo" className={styles.suave}>Por ejemplo, “Teléfono de Juan”. Así sabes cuál quitar si se pierde o si Juan ya no trabaja aquí.</p>
              <Boton type="submit" aria-disabled={isPending}>Sacar el código</Boton>
            </form>
          )}
        </section>

        <section aria-labelledby="vinculados">
          <Cinta id="vinculados">Ya vinculados</Cinta>
          {!aparatos && <p>{isError ? "No se pudo leer la lista. Revisa el internet." : "Cargando la lista…"}</p>}
          {aparatos?.length === 0 && <Vacio>Todavía ninguno. Aquí salen los teléfonos y tabletas que vayas vinculando.</Vacio>}
          {aparatos && aparatos.length > 0 && (
            <Papel>
              <ul className={styles.lista}>
                {aparatos.map(({ id, nombre, puesto, visto }) => (
                  <li key={id}>
                    <h3>{nombre}</h3>
                    <p>{PUESTOS[puesto]}. Entró por última vez el {cuando(visto)}</p>
                    <div className={styles.quitar}>
                      {porQuitar === id ? (
                        <>
                          <p>Se sale en este momento y no vuelve a entrar.</p>
                          <Boton
                            onClick={() => {
                              guardar({ quitar: id }, { onSuccess: () => avisar({ texto: `${nombre}: ya no puede entrar` }) });
                              setPorQuitar(null);
                            }}
                          >
                            Quitarlo
                          </Boton>
                          <Boton tono="contorno" onClick={() => setPorQuitar(null)}>Dejarlo</Boton>
                        </>
                      ) : (
                        <Boton tono="texto" aria-label={`Quitar ${nombre}`} onClick={() => setPorQuitar(id)}>Quitar</Boton>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </Papel>
          )}
        </section>
      </main>
      <BarraAviso aviso={aviso} quitar={quitar} />
    </>
  );
}
