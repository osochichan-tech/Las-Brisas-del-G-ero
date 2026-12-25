import { conDeshacer } from "./conDeshacer";
import type { LineaComanda } from "./comanda";
import { aplicarCompleto, type Accion, type Comanda, type Parte, type Tablero } from "./tablero";
import type { Aviso } from "./useAviso";

const HORA = "2026-12-24T19:30:00.000Z";
const renglon = (name: string): LineaComanda => ({ itemId: 1, name, size: null, price: 100, qty: 1, note: "" });
const COCTEL = renglon("Cócteles · Camarón");
const MOJARRA = renglon("Mojarras · Frita");

const nueva: Comanda = {
  id: 1, mesa: 4, estado: "nuevo", partes: [], lineas: [COCTEL, MOJARRA], total: 200, pedida: "2026-12-24T19:00:00.000Z", confirmada: null, pagada: false,
};
const cocina: Parte = { estacion: "cocina", estado: "listo", lista: "2026-12-24T19:20:00.000Z" };
const barra: Parte = { estacion: "barra", estado: "preparando", lista: null };
const enCamino: Comanda = { ...nueva, estado: "preparando", partes: [cocina, barra], confirmada: "2026-12-24T19:05:00.000Z" };

/** Toca algo con esa comanda abierta: dice cómo queda, qué se avisa y cómo queda al tocar "Deshacer".
 *  Con aplicarCompleto, como el servidor: la pantalla ya no ve lo cancelado, pero él sí lo puede regresar. */
function tocar(comanda: Comanda, que: (botones: ReturnType<typeof conDeshacer>) => void) {
  const antes: Tablero = { leido: HORA, mesas: [], comandas: [comanda], llamadas: [], pagos: [], cobradas: [] };
  let tablero = antes;
  const avisos: Aviso[] = [];
  que(conDeshacer((accion: Accion) => void (tablero = aplicarCompleto(tablero, accion, HORA)), (aviso) => avisos.push(aviso)));
  const queda = tablero;
  avisos[0].alTocar?.();
  return { antes, queda, texto: avisos[0].texto, boton: avisos[0].boton, deshecho: tablero };
}

describe("conDeshacer", () => {
  it("todo lo que se toca cambia algo, y «Deshacer» lo deja como estaba", () => {
    const casos = {
      confirmar: tocar(nueva, (b) => b.confirmar(nueva)),
      cancelar: tocar(nueva, (b) => b.cancelar(nueva)),
      "la cocina ya está": tocar({ ...enCamino, partes: [{ ...cocina, estado: "preparando", lista: null }, barra] }, (b) => b.yaEsta(enCamino, "cocina")),
      "entregar lo de la cocina": tocar(enCamino, (b) => b.entregar(enCamino, cocina)),
      "entregar lo de la barra": tocar(enCamino, (b) => b.entregar(enCamino, barra)),
      "mandar la cuenta": tocar(enCamino, (b) => b.mandarCuenta(4)),
    };
    for (const [que, { antes, queda, boton, deshecho }] of Object.entries(casos)) {
      expect(queda).withContext(que).not.toEqual(antes);
      expect(boton).withContext(que).toBe("Deshacer");
      expect(deshecho).withContext(que).toEqual(antes);
    }
  });

  it("lo de la barra se entrega de un toque: quien lo prepara es quien lo lleva", () => {
    const { queda } = tocar(enCamino, (b) => b.entregar(enCamino, barra));
    expect(queda.comandas[0].partes).toEqual([cocina, { estacion: "barra", estado: "entregado", lista: HORA }]);
  });

  it("dice qué pasó y en qué mesa", () => {
    expect(tocar(nueva, (b) => b.confirmar(nueva)).texto).toBe("La comanda de la mesa 4 ya está en cocina y barra");
    expect(tocar(enCamino, (b) => b.entregar(enCamino, barra)).texto).toBe("La mesa 4 ya tiene lo de la barra");
  });
});
