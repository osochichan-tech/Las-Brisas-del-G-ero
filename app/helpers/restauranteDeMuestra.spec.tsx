import superjson from "superjson";
import type { OutputType as Caja } from "../endpoints/admin/caja_GET.schema";
import { comanda, crearMundo } from "./restauranteDeMuestra";
import { YA_HAY_OTRA_CUENTA, type Accion, type Comanda, type Tablero } from "./tablero";

// Si al deshacer un cobro la muestra no regresa lo mismo que el servidor, quien la prueba aprende algo que no es cierto
describe("crearMundo: se porta como el servidor de verdad", () => {
  const cerveza = { itemId: 142, name: "Cerveza · Cerveza", size: null, price: 48, qty: 2, note: "" };
  const torre = { itemId: 13, name: "Entradas · Torre de mariscos", size: null, price: 260, qty: 1, note: "" };
  const entregada = { pedida: 30, confirmada: 29, barra: 20, entregada: true };
  const pideLaCuenta = { id: 9, mesa: 2, motivo: "cuenta" as const, desde: "", vista: false, como: "efectivo" as const, con: 500 };

  const pagar = (id: string, monto: number): Accion => ({ tipo: "pagar", id, mesa: 2, metodo: "efectivo", monto });

  const abrir = () => {
    const { pantalla, tableros } = crearMundo({
      abierto: false,
      comandas: [comanda(1, 2, entregada, torre, cerveza), comanda(2, 2, { pedida: 5, confirmada: 4, barra: 1 }, cerveza)],
      llamadas: [pideLaCuenta],
    });
    const enVivo = { realtime: { publish: () => {} } };
    return {
      hacer: (accion: Accion): Tablero =>
        pantalla.backend["admin/tablero_POST"]({ url: "", method: "POST", body: superjson.stringify({ sucursal: "cubitos", accion }) }, enVivo) as Tablero,
      llega: (nueva: Comanda) => void (tableros.cubitos = { ...tableros.cubitos, comandas: [...tableros.cubitos.comandas, nueva] }),
      caja: (): Caja => pantalla.backend["admin/caja_GET"](),
    };
  };

  it("al cobrar, la cuenta se cierra y el pago queda en la caja", () => {
    const { hacer, caja } = abrir();
    const tablero = hacer(pagar("p1", 452));
    expect(tablero.comandas.map((c) => c.id)).toEqual([2]); // la que falta entregar
    expect(tablero.llamadas).toEqual([]);
    expect(tablero.cobradas.map((c) => c.mesa)).toEqual([2]);
    expect(caja().pagos).toEqual([jasmine.objectContaining({ sucursal: "cubitos", mesa: 2, monto: 452, metodo: "efectivo" })]);
  });

  it("deshacer el último pago regresa las comandas, la llamada y lo que habían dado los demás", () => {
    const { hacer, caja } = abrir();
    hacer(pagar("p1", 200));
    hacer(pagar("p2", 252));
    const tablero = hacer({ tipo: "quitarPago", id: "p2" });
    expect(tablero.comandas.map((c) => [c.id, c.pagada]).sort()).toEqual([[1, false], [2, false]]);
    expect(tablero.llamadas).toEqual([pideLaCuenta]);
    expect(tablero.pagos.map((p) => p.monto)).toEqual([200]);
    expect(tablero.cobradas).toEqual([]);
    expect(caja().pagos.map((p) => [p.monto, p.quitado]).sort()).toEqual([[200, false], [252, true]]); // el dueño ve cuál quitaron
  });

  it("lo que se entregó después de pagar regresa como entregado", () => {
    const { hacer } = abrir();
    hacer(pagar("p1", 452));
    expect(hacer({ tipo: "parte", id: 2, estacion: "barra", estado: "entregado", de: "listo" }).comandas).toEqual([]);
    const { comandas } = hacer({ tipo: "quitarPago", id: "p1" });
    expect(comandas.map((c) => c.estado)).toEqual(["entregado", "entregado"]);
  });

  it("si la cuenta se cerró al corregir una comanda, regresa ya corregida", () => {
    const { hacer } = abrir();
    hacer(pagar("p1", 356));
    expect(hacer({ tipo: "corregir", id: 1, cantidades: [1, 0] }).cobradas.length).toBe(1); // le quitaron las cervezas: con 356 alcanza
    const { comandas } = hacer({ tipo: "quitarPago", id: "p1" });
    expect(comandas.find((c) => c.id === 1)?.total).toBe(260);
  });

  it("si en esa mesa ya pidieron otros, la cuenta cobrada se queda como está", () => {
    const { hacer, caja, llega } = abrir();
    hacer(pagar("p1", 452));
    llega(comanda(3, 2, { pedida: 0 }, torre));
    expect(hacer({ tipo: "quitarPago", id: "p1" }) as unknown).toEqual({ error: YA_HAY_OTRA_CUENTA });
    expect(caja().pagos.map((p) => [p.id, p.quitado])).toEqual([["p1", false]]);
  });

  it("una comanda cancelada regresa con Deshacer", () => {
    const { hacer } = abrir();
    expect(hacer({ tipo: "cancelar", id: 2, cancelada: true }).comandas.map((c) => c.id)).toEqual([1]);
    const { comandas } = hacer({ tipo: "cancelar", id: 2, cancelada: false });
    expect(comandas.find((c) => c.id === 2)?.estado).toBe("listo");
  });

  it("cada llamada tiene su número, aunque la mande el mesero", () => {
    const { hacer } = abrir();
    hacer({ tipo: "pedirCuenta", mesa: 2, pedida: false });
    const [llamada] = hacer({ tipo: "pedirCuenta", mesa: 2, pedida: true }).llamadas;
    expect(llamada.id).toBeGreaterThan(0);
  });
});
