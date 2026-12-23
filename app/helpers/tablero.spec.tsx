import { aplicar, corregir, elMasNuevo, haceCuanto, porAtender, resumirMesas, type Accion, type Comanda, type Tablero } from "./tablero";

const AHORA = "2026-12-23T19:30:00.000Z";
const aLas = (hora: string) => `2026-12-23T${hora}:00.000Z`;

const comanda = (cambios: Partial<Comanda> = {}): Comanda => ({
  id: 1,
  mesa: 4,
  estado: "nuevo",
  lineas: [],
  total: 100,
  pedida: aLas("19:00"),
  confirmada: null,
  lista: null,
  ...cambios,
});
const tablero = (cambios: Partial<Tablero> = {}): Tablero => ({
  leido: AHORA,
  mesas: [
    { numero: 4, codigo: "aaaa22" },
    { numero: 5, codigo: "bbbb33" },
  ],
  comandas: [],
  llamadas: [],
  ...cambios,
});

describe("porAtender", () => {
  it("primero quien llama, luego lo que se enfría y al final lo nuevo; en cada grupo, lo más viejo", () => {
    const pendientes = porAtender(
      tablero({
        comandas: [
          comanda({ id: 1, pedida: aLas("19:10") }),
          comanda({ id: 2, pedida: aLas("19:05") }),
          comanda({ id: 3, estado: "listo", lista: aLas("19:25") }),
          comanda({ id: 4, estado: "listo", lista: aLas("19:20") }),
        ],
        llamadas: [{ id: 9, mesa: 5, motivo: "mesero", desde: aLas("19:28") }],
      }),
    );
    expect(pendientes.map((p) => `${p.tipo} ${p.de.id}`)).toEqual(["llamada 9", "lista 4", "lista 3", "nueva 2", "nueva 1"]);
  });

  it("no pide nada por lo que está en la cocina o ya se sirvió", () => {
    expect(porAtender(tablero({ comandas: [comanda({ estado: "preparando" }), comanda({ id: 2, estado: "entregado" })] }))).toEqual([]);
  });
});

describe("aplicar", () => {
  const cambiar = (antes: Comanda, estado: Comanda["estado"], de = antes.estado) =>
    aplicar(tablero({ comandas: [antes] }), { tipo: "estado", id: 1, estado, de }, AHORA).comandas[0];

  it("anota la hora de cada paso", () => {
    expect(cambiar(comanda(), "preparando").confirmada).toBe(AHORA);
    expect(cambiar(comanda({ estado: "preparando", confirmada: aLas("19:10") }), "listo").lista).toBe(AHORA);
  });

  it("al deshacer «lista», la cocina sigue contando desde que se confirmó", () => {
    const otraVez = cambiar(comanda({ estado: "listo", confirmada: aLas("19:10"), lista: aLas("19:29") }), "preparando");
    expect(otraVez.confirmada).toBe(aLas("19:10"));
    expect(otraVez.lista).toBeNull();
  });

  it("si otra persona ya la movió, no hace nada", () => {
    const yaEnCocina = comanda({ estado: "preparando", confirmada: aLas("19:10") });
    expect(cambiar(yaEnCocina, "preparando", "nuevo")).toBe(yaEnCocina);
  });

  it("una cancelada sale del tablero", () => {
    expect(cambiar(comanda(), "cancelado")).toBeUndefined();
  });

  it("cobrar solo cierra las comandas que el mesero vio", () => {
    const quedan = aplicar(tablero({ comandas: [comanda({ id: 1 }), comanda({ id: 2 })] }), { tipo: "cobrar", ids: [1], cobrada: true }, AHORA);
    expect(quedan.comandas.map((c) => c.id)).toEqual([2]);
  });

  it("atender quita la llamada", () => {
    const llamadas = [{ id: 9, mesa: 5, motivo: "cuenta" as const, desde: AHORA }];
    expect(aplicar(tablero({ llamadas }), { tipo: "atender", id: 9 }, AHORA).llamadas).toEqual([]);
  });

  it("al cobrar se va también el aviso de la cuenta de esa mesa, y nada más ese", () => {
    const llamadas = [
      { id: 7, mesa: 4, motivo: "cuenta" as const, desde: AHORA },
      { id: 8, mesa: 4, motivo: "mesero" as const, desde: AHORA },
      { id: 9, mesa: 5, motivo: "cuenta" as const, desde: AHORA },
    ];
    const queda = aplicar(tablero({ comandas: [comanda()], llamadas }), { tipo: "cobrar", ids: [1], cobrada: true }, AHORA);
    expect(queda.llamadas.map((l) => l.id)).toEqual([8, 9]);
  });

  it("aplicar dos veces da lo mismo: la pantalla la repite si ya llegó la respuesta del servidor", () => {
    const inicio = tablero({ comandas: [comanda({ lineas: [{ itemId: 1, name: "Empanada", size: null, price: 50, qty: 2, note: "" }] })] });
    const acciones: Accion[] = [
      { tipo: "estado", id: 1, estado: "preparando", de: "nuevo" },
      { tipo: "corregir", id: 1, cantidades: [3] },
      { tipo: "cobrar", ids: [1], cobrada: true },
    ];
    for (const accion of acciones) {
      const una = aplicar(inicio, accion, AHORA);
      expect(aplicar(una, accion, AHORA)).withContext(accion.tipo).toEqual(una);
    }
  });
});

describe("corregir", () => {
  const lineas = [
    { itemId: 1, name: "Entradas · Empanada", size: null, price: 48, qty: 2, note: "" },
    { itemId: 2, name: "Cócteles · Camarón", size: "Chico", price: 105, qty: 1, note: "sin cebolla" },
  ];

  it("cambia cantidades y quita lo que quedó en cero", () => {
    expect(corregir(lineas, [3, 0])).toEqual([{ ...lineas[0], qty: 3 }]);
  });

  it("no acepta quitar todo ni una lista que no es la de esa comanda", () => {
    expect(corregir(lineas, [0, 0])).toBeNull();
    expect(corregir(lineas, [1])).toBeNull();
  });
});

describe("resumirMesas", () => {
  it("suma la cuenta de cada mesa y dice qué le falta", () => {
    const [cuatro, cinco] = resumirMesas(
      tablero({
        comandas: [comanda({ id: 1, estado: "entregado", total: 300 }), comanda({ id: 2, estado: "preparando", total: 120 })],
        llamadas: [{ id: 9, mesa: 5, motivo: "cuenta", desde: AHORA }],
      }),
    );
    expect(cuatro).toEqual(jasmine.objectContaining({ numero: 4, total: 420, aviso: "en la cocina" }));
    expect(cinco).toEqual(jasmine.objectContaining({ numero: 5, total: 0, aviso: "pide la cuenta" }));
  });

  it("no pierde la comanda de una mesa que ya no está en la lista", () => {
    expect(resumirMesas(tablero({ comandas: [comanda({ mesa: 12 })] })).map((m) => m.numero)).toEqual([4, 5, 12]);
  });
});

describe("elMasNuevo", () => {
  it("un aviso que llega tarde no tapa a uno más reciente", () => {
    const viejo = tablero({ leido: aLas("19:00") });
    const nuevo = tablero({ leido: aLas("19:01") });
    expect(elMasNuevo(nuevo, viejo)).toBe(nuevo);
    expect(elMasNuevo(viejo, nuevo)).toBe(nuevo);
    expect(elMasNuevo(undefined, viejo)).toBe(viejo); // el primero que llega
  });
});

describe("haceCuanto", () => {
  it("habla en minutos, y en horas cuando ya es mucho", () => {
    const casos: [number, string][] = [
      [-5, "ahora"], // el reloj de la tableta puede ir unos segundos atrasado
      [40, "ahora"],
      [60, "hace 1 min"],
      [59 * 60, "hace 59 min"],
      [60 * 60, "hace 1 h"],
      [75 * 60, "hace 1 h 15 min"],
    ];
    for (const [segundos, texto] of casos) {
      expect(haceCuanto(AHORA, Date.parse(AHORA) + segundos * 1000)).withContext(`${segundos} s`).toBe(texto);
    }
  });
});
