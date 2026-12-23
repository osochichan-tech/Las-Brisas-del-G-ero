import type { LineaComanda } from "./comanda";
import type { Estacion } from "./estaciones";
import { aplicar, cambiar, corregir, elMasNuevo, haceCuanto, partesEn, porAtender, porPreparar, resumirMesas, type Accion, type Comanda, type Parte, type Tablero } from "./tablero";

const AHORA = "2026-12-23T19:30:00.000Z";
const aLas = (hora: string) => `2026-12-23T${hora}:00.000Z`;

const renglon = (name: string, qty = 1): LineaComanda => ({ itemId: 1, name, size: null, price: 100, qty, note: "" });
const COCTEL = renglon("Cócteles · Camarón");
const MOJARRA = renglon("Mojarras · Frita");
const parte = (estacion: Estacion, estado: Parte["estado"] = "preparando", lista: string | null = null): Parte => ({ estacion, estado, lista });

const comanda = (cambios: Partial<Comanda> = {}): Comanda => ({
  id: 1,
  mesa: 4,
  estado: "nuevo",
  partes: [],
  lineas: [MOJARRA],
  total: 100,
  pedida: aLas("19:00"),
  confirmada: null,
  ...cambios,
});
/** Ya confirmada, con lo de la cocina y lo de la barra en el paso que se diga. */
const repartida = (cocina: Parte, barra: Parte, cambios: Partial<Comanda> = {}): Comanda =>
  comanda({ estado: "preparando", lineas: [COCTEL, MOJARRA], partes: [cocina, barra], confirmada: aLas("19:10"), ...cambios });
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
          comanda({ id: 3, estado: "listo", partes: [parte("cocina", "listo", aLas("19:25"))] }),
          comanda({ id: 4, estado: "listo", partes: [parte("cocina", "listo", aLas("19:20"))] }),
        ],
        llamadas: [{ id: 9, mesa: 5, motivo: "mesero", desde: aLas("19:28") }],
      }),
    );
    expect(pendientes.map((p) => `${p.tipo} ${p.de.id}`)).toEqual(["llamada 9", "lista 4", "lista 3", "nueva 2", "nueva 1"]);
  });

  it("avisa de cada parte por su lado, con nada más lo que hay que recoger ahí", () => {
    const [aviso, ...nadaMas] = porAtender(tablero({ comandas: [repartida(parte("cocina"), parte("barra", "listo", aLas("19:15")))] }));
    expect(nadaMas).toEqual([]);
    expect(aviso).toEqual(jasmine.objectContaining({ tipo: "lista", parte: parte("barra", "listo", aLas("19:15")) }));
    expect((aviso.de as Comanda).lineas).toEqual([COCTEL]);
  });

  it("no pide nada por lo que se está preparando o ya se sirvió", () => {
    expect(porAtender(tablero({ comandas: [repartida(parte("cocina"), parte("barra", "entregado", aLas("19:15")))] }))).toEqual([]);
  });
});

describe("porPreparar", () => {
  const LUNES = tablero({
    comandas: [
      repartida(parte("cocina"), parte("barra"), { id: 1, confirmada: aLas("19:12") }),
      repartida(parte("cocina"), parte("barra", "listo", aLas("19:15")), { id: 2, confirmada: aLas("19:08") }),
      comanda({ id: 3 }), // sin confirmar: nadie la prepara todavía
    ],
  });

  it("cada quien ve lo suyo, en el orden en que se confirmó", () => {
    expect(porPreparar(LUNES, "cocina").map((c) => c.id)).toEqual([2, 1]);
    expect(porPreparar(LUNES, "barra").map((c) => c.id)).toEqual([1]);
    expect(porPreparar(LUNES, "cocina")[1].lineas).toEqual([MOJARRA]);
    expect(porPreparar(LUNES, "barra")[0].lineas).toEqual([COCTEL]);
  });

  it("un paquete de las dos le sale a las dos", () => {
    const cubetazo = repartida(parte("cocina"), parte("barra"), { lineas: [renglon("Cubetazo · Cubetazo")] });
    for (const estacion of ["cocina", "barra"] as const) expect(porPreparar(tablero({ comandas: [cubetazo] }), estacion)[0].lineas.length).withContext(estacion).toBe(1);
  });
});

describe("partesEn", () => {
  it("lo servido, en el orden en que salió: el cóctel que llegó primero no cambia de lugar", () => {
    const servidas = partesEn([repartida(parte("cocina", "entregado", aLas("19:25")), parte("barra", "entregado", aLas("19:12")))], "entregado");
    expect(servidas.map((s) => s.parte.estacion)).toEqual(["barra", "cocina"]);
  });
});

describe("cambiar", () => {
  const NUEVA = comanda({ lineas: [COCTEL, MOJARRA], total: 200 });
  const EN_LAS_DOS = repartida(parte("cocina"), parte("barra"), { total: 200 });
  const terminar = (estacion: Estacion) => ({ tipo: "parte", id: 1, estacion, estado: "listo", de: "preparando" }) as const;

  it("al confirmarla se reparte: la cocina y la barra empiezan al mismo tiempo", () => {
    expect(cambiar(NUEVA, { tipo: "confirmar", id: 1, confirmada: true }, AHORA)).toEqual({ ...EN_LAS_DOS, confirmada: AHORA });
  });

  it("si solo pidieron cócteles, la cocina ni se entera", () => {
    const soloCoctel = cambiar(comanda({ lineas: [COCTEL] }), { tipo: "confirmar", id: 1, confirmada: true }, AHORA);
    expect(soloCoctel.partes).toEqual([parte("barra")]);
  });

  it("va tan avanzada como su parte más atrasada", () => {
    const conBarra = cambiar(EN_LAS_DOS, terminar("barra"), AHORA);
    expect(conBarra.partes).toEqual([parte("cocina"), parte("barra", "listo", AHORA)]);
    expect(conBarra.estado).toBe("preparando");
    expect(cambiar(conBarra, terminar("cocina"), AHORA).estado).toBe("listo");
  });

  it("entregar lo de la barra no toca lo de la cocina", () => {
    const lista = repartida(parte("cocina"), parte("barra", "listo", aLas("19:15")));
    const entregada = cambiar(lista, { tipo: "parte", id: 1, estacion: "barra", estado: "entregado", de: "listo" }, AHORA);
    expect(entregada.partes).toEqual([parte("cocina"), parte("barra", "entregado", aLas("19:15"))]);
    expect(entregada.estado).toBe("preparando");
  });

  it("al deshacer «Ya está», sigue contando desde que se confirmó", () => {
    const lista = repartida(parte("cocina"), parte("barra", "listo", aLas("19:29")));
    const otraVez = cambiar(lista, { tipo: "parte", id: 1, estacion: "barra", estado: "preparando", de: "listo" }, AHORA);
    expect(otraVez).toEqual(repartida(parte("cocina"), parte("barra")));
  });

  it("si otra persona ya la movió, no hace nada", () => {
    const lista = repartida(parte("cocina"), parte("barra", "listo", aLas("19:15")));
    expect(cambiar(lista, terminar("barra"), AHORA)).toBe(lista);
    expect(cambiar(lista, { tipo: "confirmar", id: 1, confirmada: true }, AHORA)).toBe(lista);
  });

  it("la confirmación se deshace, pero no si alguien ya terminó lo suyo", () => {
    const deshacer = { tipo: "confirmar", id: 1, confirmada: false } as const;
    expect(cambiar(EN_LAS_DOS, deshacer, AHORA)).toEqual(NUEVA);
    const avanzada = repartida(parte("cocina"), parte("barra", "listo", aLas("19:15")));
    expect(cambiar(avanzada, deshacer, AHORA)).toBe(avanzada);
  });

  it("si al corregir ya no queda nada de la barra, no hay que esperarla", () => {
    const servida = repartida(parte("cocina", "entregado", aLas("19:20")), parte("barra"), { total: 200 });
    const corregida = cambiar(servida, { tipo: "corregir", id: 1, cantidades: [0, 2] }, AHORA);
    expect(corregida).toEqual({ ...servida, lineas: [{ ...MOJARRA, qty: 2 }], total: 200, partes: [servida.partes[0]], estado: "entregado" });
  });

  it("al deshacer una cancelación regresa a donde iba", () => {
    const iba = repartida(parte("cocina"), parte("barra", "entregado", aLas("19:15")));
    const cancelada = cambiar(iba, { tipo: "cancelar", id: 1, cancelada: true }, AHORA);
    expect(cancelada.estado).toBe("cancelado");
    expect(cambiar(cancelada, terminar("cocina"), AHORA)).toBe(cancelada); // un toque que venía atrasado no la revive
    expect(cambiar(cancelada, { tipo: "cancelar", id: 1, cancelada: false }, AHORA)).toEqual(iba);
  });
});

describe("aplicar", () => {
  it("una cancelada sale del tablero", () => {
    expect(aplicar(tablero({ comandas: [comanda()] }), { tipo: "cancelar", id: 1, cancelada: true }, AHORA).comandas).toEqual([]);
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
    const inicio = tablero({ comandas: [comanda({ lineas: [COCTEL, MOJARRA] })] });
    const enCurso = tablero({ comandas: [repartida(parte("cocina"), parte("barra"))] });
    const casos: [Tablero, Accion][] = [
      [inicio, { tipo: "confirmar", id: 1, confirmada: true }],
      [inicio, { tipo: "corregir", id: 1, cantidades: [3, 0] }],
      [inicio, { tipo: "cancelar", id: 1, cancelada: true }],
      [inicio, { tipo: "cobrar", ids: [1], cobrada: true }],
      [enCurso, { tipo: "confirmar", id: 1, confirmada: false }],
      [enCurso, { tipo: "parte", id: 1, estacion: "barra", estado: "listo", de: "preparando" }],
    ];
    for (const [antes, accion] of casos) {
      const una = aplicar(antes, accion, AHORA);
      expect(una).withContext(accion.tipo).not.toEqual(antes);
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
        comandas: [
          comanda({ id: 1, estado: "entregado", partes: [parte("cocina", "entregado", AHORA)], total: 300 }),
          comanda({ id: 2, estado: "preparando", partes: [parte("cocina")], total: 120 }),
        ],
        llamadas: [{ id: 9, mesa: 5, motivo: "cuenta", desde: AHORA }],
      }),
    );
    expect(cuatro).toEqual(jasmine.objectContaining({ numero: 4, total: 420, aviso: "en cocina" }));
    expect(cinco).toEqual(jasmine.objectContaining({ numero: 5, total: 0, aviso: "pide la cuenta" }));
  });

  it("dice dónde está lo de cada mesa", () => {
    const aviso = (cocina: Parte["estado"], barra: Parte["estado"]) => resumirMesas(tablero({ comandas: [repartida(parte("cocina", cocina), parte("barra", barra))] }))[0].aviso;
    expect(aviso("preparando", "preparando")).toBe("en cocina y barra");
    expect(aviso("preparando", "entregado")).toBe("en cocina");
    expect(aviso("entregado", "preparando")).toBe("en barra");
    expect(aviso("preparando", "listo")).toBe("listo en barra");
    expect(aviso("listo", "listo")).toBe("listo en cocina y barra");
    expect(aviso("entregado", "entregado")).toBeNull();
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
