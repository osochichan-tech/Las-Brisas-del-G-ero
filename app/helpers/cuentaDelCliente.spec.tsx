import { cuentaDelCliente, llamadaSchema } from "./cuentaDelCliente";
import type { LineaComanda } from "./comanda";
import type { Comanda, Llamada, Tablero } from "./tablero";

const BANCO = { banco: "Banco de ejemplo", clabe: "0".repeat(18), titular: "Quien reciba el dinero" };
const linea = (name: string, price: number, qty = 1, note = ""): LineaComanda => ({ itemId: 1, name, size: null, price, qty, note });
const comanda = (id: number, mesa: number, lineas: LineaComanda[], cambios: Partial<Comanda> = {}): Comanda => ({
  id, mesa, estado: "entregado", partes: [], lineas, total: lineas.reduce((s, l) => s + l.price * l.qty, 0), pedida: "2026-12-24T19:00:00.000Z", confirmada: null, pagada: false, ...cambios,
});
const pide = (mesa: number, como: Llamada["como"], con: number | null): Llamada => ({ id: 1, mesa, motivo: "cuenta", desde: "2026-12-24T19:30:00.000Z", vista: false, como, con });
const tablero = (cambios: Partial<Tablero>): Tablero => ({ leido: "", mesas: [2, 5].map((numero) => ({ numero, codigo: "abcdef" })), comandas: [], llamadas: [], pagos: [], cobradas: [], ...cambios });
const pago = (mesa: number, monto: number) => ({ id: crypto.randomUUID(), mesa, metodo: "efectivo" as const, monto, hora: "2026-12-24T19:40:00.000Z" });

const OPCIONES = { banco: BANCO, enLinea: false };

describe("cuentaDelCliente", () => {
  it("junta lo que pidió toda la mesa, y nada de las otras", () => {
    const cuenta = cuentaDelCliente(
      tablero({ comandas: [comanda(1, 2, [linea("Cerveza · Cerveza", 48, 2, "Bien fría")]), comanda(2, 2, [linea("Cerveza · Cerveza", 48), linea("Entradas · Torre de mariscos", 260)]), comanda(3, 5, [linea("Caldos · Cazuela", 185)])] }),
      2,
      OPCIONES,
    );
    expect(cuenta.falta).toBe(404);
    expect(cuenta.lineas).toEqual([
      { cantidad: 3, nombre: "Cerveza · Cerveza", tamano: null, precio: 48, nota: "" },
      { cantidad: 1, nombre: "Entradas · Torre de mariscos", tamano: null, precio: 260, nota: "" },
    ]);
  });

  it("dice lo que falta y lo que ya dieron", () => {
    const cuenta = cuentaDelCliente(tablero({ comandas: [comanda(1, 2, [linea("Torre", 260)])], pagos: [pago(2, 100), pago(5, 90)] }), 2, OPCIONES);
    expect([cuenta.falta, cuenta.pagado]).toEqual([160, 100]);
  });

  it("si ya la pidió, dice cómo va a pagar", () => {
    const conLlamada = (llamadas: Llamada[]) => cuentaDelCliente(tablero({ comandas: [comanda(1, 2, [linea("Torre", 260)])], llamadas }), 2, OPCIONES).pedida;
    expect(conLlamada([])).toBeNull();
    expect(conLlamada([pide(5, "terminal", null)])).toBeNull();
    expect(conLlamada([pide(2, "efectivo", 300)])).toEqual({ como: "efectivo", con: 300 });
    expect(conLlamada([pide(2, null, null)])).toEqual({ como: null, con: null }); // se la mandó el mesero
  });

  it("ya cerrada, dice cuánto se pagó por ella y no lo de otra mesa", () => {
    const cobradas = [{ mesa: 5, hora: "3", pagos: [pago(5, 90)] }, { mesa: 2, hora: "2", pagos: [pago(2, 200), pago(2, 60)] }, { mesa: 2, hora: "1", pagos: [pago(2, 999)] }];
    const cuenta = cuentaDelCliente(tablero({ cobradas }), 2, OPCIONES);
    expect([cuenta.falta, cuenta.pagado, cuenta.lineas.length]).toEqual([0, 260, 0]);
  });

  it("si pagó antes de que le llevaran todo, tampoco debe", () => {
    const cuenta = cuentaDelCliente(tablero({ comandas: [comanda(1, 2, [linea("Torre", 260)], { estado: "preparando", pagada: true })], cobradas: [{ mesa: 2, hora: "1", pagos: [pago(2, 260)] }] }), 2, OPCIONES);
    expect([cuenta.falta, cuenta.pagado, cuenta.lineas.length]).toEqual([0, 260, 0]);
  });

  it("la cuenta de banco trae el nombre de alguien: solo se da si hay algo que pagar", () => {
    const transferencia = (comandas: Comanda[]) => cuentaDelCliente(tablero({ comandas }), 2, OPCIONES).transferencia;
    expect(transferencia([comanda(1, 2, [linea("Torre", 260)])])).toEqual(BANCO);
    expect(transferencia([])).toBeNull();
    expect(transferencia([comanda(1, 5, [linea("Torre", 260)])])).toBeNull(); // la que debe es otra mesa
  });

  it("si vuelve a pedir después de pagar, no le suma lo de antes", () => {
    const cuenta = cuentaDelCliente(tablero({ comandas: [comanda(2, 2, [linea("Cerveza", 48)])], cobradas: [{ mesa: 2, hora: "1", pagos: [pago(2, 260)] }] }), 2, OPCIONES);
    expect([cuenta.falta, cuenta.pagado]).toEqual([48, 0]);
  });

  it("si dieron de más, no debe nada: lo arregla el mesero", () => {
    const cuenta = cuentaDelCliente(tablero({ comandas: [comanda(1, 2, [linea("Cerveza", 48)])], pagos: [pago(2, 100)] }), 2, OPCIONES);
    expect([cuenta.falta, cuenta.pagado]).toEqual([0, 48]);
  });

  it("solo ofrece lo que el dueño tiene listo", () => {
    const formas = (banco: typeof BANCO | null, enLinea: boolean) => {
      const { transferencia, enLinea: tarjeta } = cuentaDelCliente(tablero({ comandas: [comanda(1, 2, [linea("Torre", 260)])] }), 2, { banco, enLinea });
      return [transferencia, tarjeta];
    };
    expect(formas(null, false)).toEqual([null, false]);
    expect(formas(BANCO, true)).toEqual([BANCO, true]);
  });
});

describe("llamadaSchema", () => {
  const DESDE = { sucursal: "cubitos", mesa: 2, codigo: "7kq2m" };
  const queda = (llamada: object) => {
    const leida = llamadaSchema.safeParse({ ...DESDE, ...llamada }).data;
    return leida && [leida.motivo, leida.como, leida.con];
  };

  it("acepta lo que manda la carta de hoy, que todavía no dice cómo", () => {
    expect(queda({ motivo: "mesero" })).toEqual(["mesero", null, null]);
    expect(queda({ motivo: "cuenta" })).toEqual(["cuenta", null, null]);
  });

  it("dice cómo va a pagar y con cuánto", () => {
    expect(queda({ motivo: "cuenta", como: "efectivo", con: 700 })).toEqual(["cuenta", "efectivo", 700]);
    expect(queda({ motivo: "cuenta", como: "terminal", con: null })).toEqual(["cuenta", "terminal", null]);
  });

  it("un teléfono no puede decir que ya pagó en línea: eso lo avisa la empresa de cobros", () => {
    expect(queda({ motivo: "cuenta", como: "enlinea" })).toBeUndefined();
    expect(queda({ motivo: "pagada" })).toBeUndefined();
  });

  it("no acepta cantidades raras", () => {
    for (const con of [0, -50, 99.5, 1_000_000, "700"]) expect(queda({ motivo: "cuenta", como: "efectivo", con })).toBeUndefined();
  });
});
