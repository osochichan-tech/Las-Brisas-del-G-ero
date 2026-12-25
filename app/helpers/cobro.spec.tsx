import type { LineaComanda } from "./comanda";
import { bancoSchema, billetes, clabeBien, enGrupos, juntar, limpiarClabe, porMetodo, queLlevar, tocaA } from "./cobro";

describe("billetes: con cuánto puede pagar", () => {
  it("propone lo que de verdad trae la gente, de menos a más", () => {
    const casos: [number, number[]][] = [
      [605, [650, 700, 1000]],
      [284, [300, 500, 1000]],
      [48, [50, 100, 500]],
      [1157, [1200, 1500, 2000]],
      [500, [1000]], // el billete exacto ya es "Justo"
      [1000, []],
    ];
    for (const [monto, propuestas] of casos) expect(billetes(monto)).withContext(`$${monto}`).toEqual(propuestas);
  });

  it("si el cliente ya dijo con cuánto, ese también sale, en su lugar", () => {
    expect(billetes(500, 700)).toEqual([700, 1000]);
    expect(billetes(605, 700)).toEqual([650, 700, 1000]);
    expect(billetes(605, 2000)).toEqual([650, 700, 1000, 2000]);
  });

  it("pero no si ya no alcanza, porque pidieron algo más", () => {
    for (const dijo of [500, 605, null]) expect(billetes(605, dijo)).withContext(`dijo ${dijo}`).toEqual([650, 700, 1000]);
  });
});

describe("tocaA: cuánto le toca a cada quien", () => {
  it("parejo, sin centavos", () => {
    expect(tocaA(600, 3)).toBe(200);
    expect(tocaA(605, 1)).toBe(605);
  });

  it("si no sale exacto, los primeros ponen un peso más y al final no sobra ni falta", () => {
    expect([tocaA(605, 3), tocaA(605 - 202, 2), tocaA(605 - 202 - 202, 1)]).toEqual([202, 202, 201]);
    for (const total of [605, 1157, 730, 100, 7]) {
      for (const entre of [2, 3, 4, 7]) {
        let falta = total;
        const pagos: number[] = [];
        for (let quedan = entre; quedan > 0; quedan--) {
          pagos.push(tocaA(falta, quedan));
          falta -= pagos.at(-1)!;
        }
        expect(falta).withContext(`$${total} entre ${entre}`).toBe(0);
        expect(Math.max(...pagos) - Math.min(...pagos)).withContext(`$${total} entre ${entre}: ${pagos}`).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("queLlevar: lo que dijo el cliente, en palabras para quien va a la mesa", () => {
  it("en efectivo, cuánto cambio hay que darle", () => {
    expect(queLlevar({ como: "efectivo", con: 700 }, 605)).toBe("Paga con $700, son $95 de cambio");
    expect(queLlevar({ como: "efectivo", con: 605 }, 605)).toBe("Paga justo, en efectivo");
    expect(queLlevar({ como: "efectivo", con: null }, 605)).toBe("Paga en efectivo");
  });

  it("si después pidieron algo más y ya no alcanza con lo que dijo, no inventa el cambio", () => {
    expect(queLlevar({ como: "efectivo", con: 700 }, 810)).toBe("Paga en efectivo");
  });

  it("si ya dieron de más no dice nada: a ellos hay que regresarles, no cobrarles", () => {
    expect(queLlevar({ como: "efectivo", con: 500 }, -50)).toBeNull();
    expect(queLlevar({ como: "terminal", con: null }, -50)).toBeNull();
  });

  it("con tarjeta o transferencia, qué hace falta", () => {
    expect(queLlevar({ como: "terminal", con: null }, 605)).toContain("terminal");
    expect(queLlevar({ como: "transferencia", con: null }, 605)).toContain("app del banco");
  });

  it("si no dijo cómo, no dice nada", () => {
    expect(queLlevar({ como: null, con: null }, 605)).toBeNull();
  });
});

describe("porMetodo: lo que debe haber en la caja, en la terminal y en el banco", () => {
  it("suma cada forma de pago por su lado; las que nadie usó salen en cero", () => {
    const cobros = [
      { metodo: "efectivo" as const, monto: 600 },
      { metodo: "terminal" as const, monto: 250 },
      { metodo: "efectivo" as const, monto: 45 },
    ];
    expect(porMetodo(cobros)).toEqual({ efectivo: 645, terminal: 250, transferencia: 0, enlinea: 0 });
  });
});

describe("juntar: la cuenta de toda la mesa", () => {
  const linea = (cambios: Partial<LineaComanda>): LineaComanda => ({ itemId: 1, name: "Cerveza · Cerveza", size: null, price: 48, qty: 1, note: "", ...cambios });

  it("lo mismo pedido en varias rondas sale en un solo renglón, en el orden en que llegó", () => {
    const mojarra = linea({ itemId: 2, name: "Mojarras · Frita", price: 210 });
    expect(juntar([linea({ qty: 2 }), mojarra, linea({ qty: 3, note: "Bien fría" })])).toEqual([linea({ qty: 5 }), mojarra]);
  });

  it("otro tamaño u otro precio es otro renglón", () => {
    const chica = linea({ size: "Vaso", price: 35 });
    const jarra = linea({ size: "Jarra", price: 105 });
    const deAntes = linea({ size: "Jarra", price: 95 }); // le cambiaron el precio entre una ronda y otra
    expect(juntar([chica, jarra, deAntes])).toEqual([chica, jarra, deAntes]);
  });
});

describe("la CLABE", () => {
  const BUENA = "032180000118359719"; // la de ejemplo que usa todo mundo para explicar cómo se calcula

  it("da igual si la escriben con espacios o guiones", () => {
    expect(limpiarClabe(" 032 180-00011835971 9 ")).toBe(BUENA);
  });

  it("el último número comprueba los otros 17: si te equivocas en uno, ya no cuadra", () => {
    expect(clabeBien(BUENA)).toBeTrue();
    for (let i = 0; i < 18; i++) {
      const otro = (Number(BUENA[i]) + 1) % 10;
      expect(clabeBien(BUENA.slice(0, i) + otro + BUENA.slice(i + 1))).withContext(`el número ${i + 1}`).toBeFalse();
    }
  });

  it("tienen que ser 18 números", () => {
    for (const mala of ["", BUENA.slice(1), `${BUENA}0`, "4152313312345678", "03218000011835971x"]) expect(clabeBien(mala)).withContext(mala).toBeFalse();
  });

  it("se enseña de tres en tres, para copiarla sin perderse", () => {
    expect(enGrupos(BUENA)).toBe("032 180 000 118 359 719");
  });
});

describe("bancoSchema: a dónde transfieren los clientes", () => {
  const datos = { banco: " STP ", clabe: "032 180 000 118 359 719", titular: "Mariscos de Ejemplo" };

  it("guarda la CLABE sin espacios", () => {
    expect(bancoSchema.parse(datos)).toEqual({ banco: "STP", clabe: "032180000118359719", titular: "Mariscos de Ejemplo" });
  });

  it("no acepta una CLABE con un número equivocado, ni datos a medias", () => {
    expect(bancoSchema.safeParse({ ...datos, clabe: "032 180 000 118 359 718" }).success).toBe(false);
    expect(bancoSchema.safeParse({ ...datos, titular: " " }).success).toBe(false);
    expect(bancoSchema.safeParse({ ...datos, banco: "" }).success).toBe(false);
  });
});
