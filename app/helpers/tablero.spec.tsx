import type { Metodo, Pago } from "./cobro";
import type { LineaComanda } from "./comanda";
import type { Estacion } from "./estaciones";
import {
  aplicar, aplicarCompleto, cambiar, conPago, corregir, diceQueNo, elMasNuevo, haceCuanto, paraElTimbre, partesEn, porAtender, porCobrar, porPreparar, resumirMesas,
  sePuedeDeshacer, YA_HAY_OTRA_CUENTA, YA_PASO_RATO,
  type Accion, type Comanda, type Llamada, type Parte, type Tablero,
} from "./tablero";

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
  pagada: false,
  ...cambios,
});
/** Ya servida: lo único que falta es que la paguen. */
const servida = (id: number, mesa: number, total: number, cambios: Partial<Comanda> = {}): Comanda =>
  comanda({ id, mesa, total, estado: "entregado", partes: [parte("cocina", "entregado", AHORA)], ...cambios });
const llamada = (cambios: Partial<Llamada> = {}): Llamada => ({ id: 9, mesa: 5, motivo: "mesero", desde: AHORA, vista: false, como: null, con: null, ...cambios });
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
  pagos: [],
  cobradas: [],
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
        llamadas: [llamada({ desde: aLas("19:28") })],
      }),
    );
    expect(pendientes.map((p) => `${p.tipo} ${p.de.id}`)).toEqual(["llamada 9", "lista 4", "lista 3", "nueva 2", "nueva 1"]);
  });

  it("quien llama va antes que quien pide la cuenta, aunque la haya pedido primero: en la barra la cuenta es larga y lo taparía", () => {
    const llamadas = [llamada({ id: 1, motivo: "cuenta", desde: aLas("19:20") }), llamada({ id: 2, desde: aLas("19:28") }), llamada({ id: 3, desde: aLas("19:25") })];
    expect(porAtender(tablero({ llamadas })).map((p) => p.de.id)).toEqual([3, 2, 1]);
  });

  it("avisa de cada parte por su lado, con nada más lo que hay que recoger ahí", () => {
    const [aviso, ...nadaMas] = porAtender(tablero({ comandas: [repartida(parte("cocina"), parte("barra", "listo", aLas("19:15")))] }));
    expect(nadaMas).toEqual([]);
    expect(aviso).toEqual(jasmine.objectContaining({ tipo: "lista", parte: parte("barra", "listo", aLas("19:15")) }));
    expect((aviso.de as Comanda).lineas).toEqual([COCTEL]);
  });

  it("no pide nada por lo que está haciendo la cocina o ya se sirvió", () => {
    expect(porAtender(tablero({ comandas: [repartida(parte("cocina"), parte("barra", "entregado", aLas("19:15")))] }))).toEqual([]);
  });

  it("al final, lo que hay que preparar en la barra: lo hace quien atiende las mesas", () => {
    const pendientes = porAtender(
      tablero({
        comandas: [
          repartida(parte("cocina"), parte("barra"), { id: 1, confirmada: aLas("19:12") }),
          repartida(parte("cocina", "listo", aLas("19:20")), parte("barra"), { id: 2, confirmada: aLas("19:08") }),
          comanda({ id: 3 }),
        ],
        llamadas: [llamada()],
      }),
    );
    expect(pendientes.map((p) => `${p.tipo} ${p.de.id}`)).toEqual(["llamada 9", "lista 2", "nueva 3", "preparar 2", "preparar 1"]);
    expect((pendientes[4].de as Comanda).lineas).withContext("nada más lo suyo").toEqual([COCTEL]);
  });
});

describe("paraElTimbre", () => {
  const suena = (cambios: Partial<Tablero>) => paraElTimbre(porAtender(tablero(cambios)));

  it("cada cosa con su sonido: quien pide la cuenta no suena igual que quien llama", () => {
    const llamadas = [llamada({ id: 1 }), llamada({ id: 2, motivo: "cuenta" }), llamada({ id: 3, motivo: "pagada" })];
    expect(suena({ llamadas })).toEqual(["llamada-1", "cuenta-2", "cuenta-3"]);
  });

  it("si la cocina termina y luego termina la barra, suena las dos veces", () => {
    const listas = (barra: Parte) => suena({ comandas: [repartida(parte("cocina", "listo", aLas("19:20")), barra)] });
    const yaSono = listas(parte("barra"));
    expect(listas(parte("barra", "listo", aLas("19:22"))).filter((clave) => !yaSono.includes(clave))).toEqual(["lista-1-barra"]);
  });

  it("lo que se está preparando en la barra no suena: ya sonó cuando lo pidieron, y no hay que recordárselo a quien lo está haciendo", () => {
    expect(suena({ comandas: [repartida(parte("cocina"), parte("barra"))] })).toEqual([]);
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
    expect(porPreparar(LUNES, "cocina").map(({ de }) => de.id)).toEqual([2, 1]);
    expect(porPreparar(LUNES, "barra").map(({ de }) => de.id)).toEqual([1]);
    expect(porPreparar(LUNES, "cocina")[1].de.lineas).toEqual([MOJARRA]);
    expect(porPreparar(LUNES, "barra")[0].de.lineas).toEqual([COCTEL]);
  });

  it("un paquete de las dos le sale a las dos", () => {
    const cubetazo = repartida(parte("cocina"), parte("barra"), { lineas: [renglon("Cubetazo · Cubetazo")] });
    for (const estacion of ["cocina", "barra"] as const) expect(porPreparar(tablero({ comandas: [cubetazo] }), estacion)[0].de.lineas.length).withContext(estacion).toBe(1);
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

  it("atender quita la llamada", () => {
    expect(aplicar(tablero({ llamadas: [llamada()] }), { tipo: "atender", id: 9 }, AHORA).llamadas).toEqual([]);
  });

  it("aplicar dos veces da lo mismo: la pantalla la repite si ya llegó la respuesta del servidor", () => {
    const inicio = tablero({ comandas: [comanda({ lineas: [COCTEL, MOJARRA] })] });
    const enCurso = tablero({ comandas: [repartida(parte("cocina"), parte("barra"))] });
    const casos: [Tablero, Accion][] = [
      [inicio, { tipo: "confirmar", id: 1, confirmada: true }],
      [inicio, { tipo: "corregir", id: 1, cantidades: [3, 0] }],
      [inicio, { tipo: "cancelar", id: 1, cancelada: true }],
      [inicio, { tipo: "pedirCuenta", mesa: 4, pedida: true }],
      [inicio, { tipo: "pagar", id: "p1", mesa: 4, metodo: "efectivo", monto: 60 }],
      [inicio, { tipo: "pagar", id: "p1", mesa: 4, metodo: "efectivo", monto: 100 }],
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

describe("pagar", () => {
  const paga = (monto: number, cambios: Partial<Extract<Accion, { tipo: "pagar" }>> = {}): Accion => ({ tipo: "pagar", id: "p1", mesa: 4, metodo: "efectivo", monto, ...cambios });
  const cuatro = (de: Tablero) => resumirMesas(de).find((m) => m.numero === 4)!;
  const CENARON = tablero({
    comandas: [servida(1, 4, 400), servida(2, 4, 205), servida(3, 5, 90)],
    llamadas: [llamada({ id: 6, mesa: 4, motivo: "mesero" }), llamada({ id: 7, mesa: 4, motivo: "cuenta" }), llamada({ id: 8, mesa: 5, motivo: "cuenta" })],
  });

  it("con el total, la cuenta se cierra: la mesa queda libre, se va ese aviso y ningún otro, y las demás mesas siguen igual", () => {
    const queda = aplicar(CENARON, paga(605), AHORA);
    expect(queda.comandas.map((c) => c.id)).toEqual([3]);
    expect(queda.llamadas.map((l) => l.id)).toEqual([6, 8]);
    expect(queda.pagos).toEqual([]);
    expect(queda.cobradas).toEqual([{ mesa: 4, hora: AHORA, pagos: [{ id: "p1", mesa: 4, metodo: "efectivo", monto: 605, hora: AHORA }] }]);
  });

  it("entre varios: cada pago baja lo que falta y el último cierra la cuenta", () => {
    const uno = aplicar(CENARON, paga(202), AHORA);
    expect(cuatro(uno)).toEqual(jasmine.objectContaining({ total: 605, falta: 403 }));
    expect(uno.comandas.length).toBe(3);

    const dos = aplicar(uno, paga(403, { id: "p2", metodo: "terminal" }), AHORA);
    expect(cuatro(dos).falta).toBe(0);
    expect(dos.cobradas[0].pagos.map((p) => [p.metodo, p.monto])).toEqual([["efectivo", 202], ["terminal", 403]]);
  });

  it("nadie paga más de lo que falta", () => {
    expect(aplicar(CENARON, paga(700), AHORA).cobradas[0].pagos[0].monto).toBe(605);
  });

  it("si el mesero y la barra cobran la misma mesa a la vez, el segundo ya no se anota", () => {
    const cobrada = aplicar(CENARON, paga(605), AHORA);
    expect(aplicar(cobrada, paga(605, { id: "p2" }), AHORA)).toBe(cobrada);
  });

  it("si piden algo más mientras pagan, eso queda por cobrar", () => {
    const conOtra = { ...CENARON, comandas: [...CENARON.comandas, servida(4, 4, 100)] };
    expect(cuatro(aplicar(conOtra, paga(605), AHORA)).falta).toBe(100);
  });

  it("si el mesero corrige y ya con lo que dieron alcanza, la cuenta se cierra sola", () => {
    const aMedias = tablero({ comandas: [servida(1, 4, 300, { lineas: [{ ...MOJARRA, qty: 3 }] })], pagos: [{ id: "p1", mesa: 4, metodo: "efectivo", monto: 200, hora: AHORA }] });
    expect(aplicar(aMedias, { tipo: "corregir", id: 1, cantidades: [2] }, AHORA).comandas).toEqual([]);
  });

  it("si al corregir resulta que ya dieron de más, no se cierra: dice cuánto hay que regresarles", () => {
    const aMedias = tablero({ comandas: [servida(1, 4, 300, { lineas: [{ ...MOJARRA, qty: 3 }] })], pagos: [{ id: "p1", mesa: 4, metodo: "efectivo", monto: 200, hora: AHORA }] });
    const corregida = aplicar(aMedias, { tipo: "corregir", id: 1, cantidades: [1] }, AHORA);
    expect(cuatro(corregida)).toEqual(jasmine.objectContaining({ total: 100, falta: -100 }));
    expect(porCobrar(resumirMesas(corregida)).pedidas.map((m) => m.numero)).withContext("nadie la pierde de vista").toEqual([4]);
  });

  it("el mismo pago mandado dos veces se anota una, aunque la mesa ya haya pedido otra cosa", () => {
    const cobrada = aplicar(CENARON, paga(605), AHORA);
    const volvieron = { ...cobrada, comandas: [...cobrada.comandas, servida(9, 4, 80)] };
    expect(aplicar(volvieron, paga(605), AHORA)).toBe(volvieron);
  });

  it("si pagan antes de que les lleven todo, la cocina no pierde la comanda: se va hasta que se entrega", () => {
    const falta = comanda({ id: 2, estado: "listo", partes: [parte("cocina", "listo", AHORA)] });
    const pagada = aplicar(tablero({ comandas: [servida(1, 4, 100), falta] }), paga(200), AHORA);
    expect(pagada.comandas).toEqual([{ ...falta, pagada: true }]);
    expect(cuatro(pagada)).toEqual(jasmine.objectContaining({ total: 0, falta: 0, aviso: "listo en cocina" }));

    expect(aplicar(pagada, { tipo: "corregir", id: 2, cantidades: [5] }, AHORA)).withContext("lo pagado ya no se corrige").toBe(pagada);
    expect(aplicar(pagada, { tipo: "cancelar", id: 2, cancelada: true }, AHORA)).withContext("ni se cancela").toBe(pagada);
    expect(aplicar(pagada, { tipo: "parte", id: 2, estacion: "cocina", estado: "entregado", de: "listo" }, AHORA).comandas).toEqual([]);
  });

  it("deshacer un pago a medias lo quita; el de una cuenta cerrada la saca de las cobradas y lo demás lo regresa el servidor", () => {
    const aMedias = aplicar(CENARON, paga(200), AHORA);
    expect(aplicar(aMedias, { tipo: "quitarPago", id: "p1" }, AHORA)).toEqual(CENARON);
    expect(aplicar(aplicar(CENARON, paga(605), AHORA), { tipo: "quitarPago", id: "p1" }, AHORA).cobradas).toEqual([]);
  });

  it("si dieron de más y se quita justo lo que sobra, la cuenta se cierra con lo demás", () => {
    // Dieron $60 y $40, y luego les quitaron platillos hasta quedar en $40
    const deMas = tablero({
      comandas: [servida(1, 4, 40)],
      llamadas: [llamada({ mesa: 4, motivo: "cuenta" })],
      pagos: [60, 40].map((monto, i) => ({ id: `p${i + 1}`, mesa: 4, metodo: "efectivo", monto, hora: aLas("19:2" + i) })),
    });
    const queda = aplicar(deMas, { tipo: "quitarPago", id: "p1" }, AHORA);
    expect([queda.comandas, queda.pagos, queda.llamadas]).toEqual([[], [], []]);
    expect(queda.cobradas.map((c) => [c.hora, c.pagos.map((p) => p.id)])).toEqual([[AHORA, ["p2"]]]);
  });

  it("quitar un pago que no está no mueve nada", () => {
    expect(aplicar(CENARON, { tipo: "quitarPago", id: "p9" }, AHORA)).toBe(CENARON);
  });

  it("se acuerda de las últimas cinco cobradas, la más reciente primero", () => {
    let hoy = tablero({ comandas: [1, 2, 3, 4, 5, 6].map((mesa) => servida(mesa, mesa, 100)) });
    for (const mesa of [1, 2, 3, 4, 5, 6]) hoy = aplicar(hoy, paga(100, { id: `p${mesa}`, mesa }), AHORA);
    expect(hoy.cobradas.map((c) => c.mesa)).toEqual([6, 5, 4, 3, 2]);
  });

  it("una cuenta cobrada no se vuelve a abrir si en esa mesa ya hay otra: a los que siguen se les juntaría", () => {
    const cobrada = aplicar(CENARON, paga(605), AHORA);
    const yaHayOtros = { ...cobrada, comandas: [...cobrada.comandas, servida(20, 4, 48)] };
    expect(aplicar(yaHayOtros, { tipo: "quitarPago", id: "p1" }, AHORA)).toBe(yaHayOtros);
    const enOtraMesa = { ...cobrada, comandas: [...cobrada.comandas, servida(20, 5, 48)] };
    expect(aplicar(enOtraMesa, { tipo: "quitarPago", id: "p1" }, AHORA).cobradas).withContext("lo de otra mesa no estorba").toEqual([]);
  });

  it("la barra puede deshacer una cuenta recién cobrada, mientras en la mesa no haya otra", () => {
    const cobradaA = (hora: string, metodo: Metodo = "efectivo", comandas: Comanda[] = []) =>
      sePuedeDeshacer({ mesa: 4, hora: aLas(hora), pagos: [{ id: "p1", mesa: 4, metodo, monto: 605, hora: aLas(hora) }] }, resumirMesas(tablero({ comandas })), Date.parse(AHORA));
    expect(cobradaA("19:16")).withContext("hace 14 minutos").toBeTrue();
    expect(cobradaA("19:15")).withContext("hace 15").toBeFalse();
    expect(cobradaA("19:30", "enlinea")).withContext("lo que pagaron en línea lo regresa la empresa de cobros").toBeFalse();
    expect(cobradaA("19:30", "efectivo", [servida(20, 4, 48)])).withContext("ya pidieron otros en esa mesa").toBeFalse();
    expect(cobradaA("19:30", "efectivo", [servida(20, 5, 48)])).withContext("los de otra mesa no cuentan").toBeTrue();
  });

  it("lo que confirma la empresa de cobros sigue las mismas reglas", () => {
    const pago: Pago = { id: "p1", mesa: 4, metodo: "enlinea", monto: 605, hora: AHORA };
    const pagada = conPago(CENARON, pago);
    expect(pagada.cobradas).toEqual([{ mesa: 4, hora: AHORA, pagos: [pago] }]);
    expect(aplicar(pagada, { tipo: "quitarPago", id: "p1" }, AHORA)).withContext("ese dinero no está en la caja: aquí no se puede regresar").toEqual(pagada);
  });
});

describe("aplicarCompleto: lo que necesita el servidor para guardar", () => {
  const paga = (monto: number): Accion => ({ tipo: "pagar", id: "p1", mesa: 4, metodo: "efectivo", monto });
  const DOS = tablero({ comandas: [servida(1, 4, 100), comanda({ id: 2, lineas: [COCTEL, MOJARRA], total: 200 })] });

  it("todavía trae lo que se pagó o se canceló, para saber cómo quedó", () => {
    expect(aplicarCompleto(DOS, paga(300), AHORA).comandas.map((c) => [c.id, c.estado, c.pagada])).toEqual([[1, "entregado", true], [2, "nuevo", true]]);
    expect(aplicarCompleto(DOS, { tipo: "cancelar", id: 2, cancelada: true }, AHORA).comandas.map((c) => c.estado)).toEqual(["entregado", "cancelado"]);
  });

  it("si al corregir se completa la cuenta, trae la comanda corregida y ya pagada", () => {
    const aMedias = tablero({ comandas: [servida(1, 4, 300, { lineas: [{ ...MOJARRA, qty: 3 }] })], pagos: [{ id: "p1", mesa: 4, metodo: "efectivo", monto: 200, hora: AHORA }] });
    const [corregida] = aplicarCompleto(aMedias, { tipo: "corregir", id: 1, cantidades: [2] }, AHORA).comandas;
    expect([corregida.total, corregida.pagada]).toEqual([200, true]);
  });

  it("una cancelada no se cobra", () => {
    const conCancelada = tablero({ comandas: [servida(1, 4, 100), comanda({ id: 2, estado: "cancelado", total: 200 })] });
    const cobrada = aplicarCompleto(conCancelada, paga(500), AHORA);
    expect(cobrada.cobradas[0].pagos[0].monto).toBe(100);
    expect(cobrada.comandas.map((c) => c.pagada)).toEqual([true, false]);
  });

  it("si no cambia nada regresa el mismo tablero: no hay nada que guardar", () => {
    expect(aplicarCompleto(DOS, { tipo: "parte", id: 1, estacion: "cocina", estado: "listo", de: "preparando" }, AHORA)).toBe(DOS);
  });
});

describe("cuando el servidor dice que no", () => {
  it("es un aviso para la persona, no una falla del internet: reintentar no sirve", () => {
    expect([YA_HAY_OTRA_CUENTA, YA_PASO_RATO].map(diceQueNo)).toEqual([true, true]);
    expect(["No se pudo guardar", "Failed to fetch", "Inicia sesión"].map(diceQueNo)).toEqual([false, false, false]);
  });
});

describe("la cuenta en la barra", () => {
  const CUENTA = llamada({ id: 7, mesa: 4, motivo: "cuenta", desde: aLas("19:20"), como: "efectivo", con: 700 });

  it("«Ya voy» calla el aviso del mesero, pero la cuenta sigue en la barra hasta que se cobra", () => {
    const queda = aplicar(tablero({ comandas: [servida(1, 4, 605)], llamadas: [CUENTA] }), { tipo: "atender", id: 7 }, AHORA);
    expect(porAtender(queda)).toEqual([]);
    expect(porCobrar(resumirMesas(queda)).pedidas.map((m) => m.cuenta)).toEqual([{ ...CUENTA, vista: true }]);
  });

  it("si la mesa no tiene nada anotado no hay cuenta que esperar: «Ya voy» la quita", () => {
    expect(aplicar(tablero({ llamadas: [CUENTA] }), { tipo: "atender", id: 7 }, AHORA).llamadas).toEqual([]);
  });

  it("el mesero también la puede mandar, si se la pidieron de palabra; y arrepentirse", () => {
    const antes = tablero({ comandas: [servida(1, 4, 605)] });
    const mandada = aplicar(antes, { tipo: "pedirCuenta", mesa: 4, pedida: true }, AHORA);
    expect(porCobrar(resumirMesas(mandada)).pedidas.map((m) => m.numero)).toEqual([4]);
    expect(porAtender(mandada)).withContext("él ya sabe: no le suena").toEqual([]);
    expect(aplicar(mandada, { tipo: "pedirCuenta", mesa: 4, pedida: false }, AHORA)).toEqual(antes);
    expect(aplicar(antes, { tipo: "pedirCuenta", mesa: 5, pedida: true }, AHORA)).withContext("la 5 no debe nada").toBe(antes);
  });

  it("si ya la había pedido el cliente, mandarla otra vez no borra con cuánto va a pagar", () => {
    const antes = tablero({ comandas: [servida(1, 4, 605)], llamadas: [CUENTA] });
    expect(aplicar(antes, { tipo: "pedirCuenta", mesa: 4, pedida: true }, AHORA)).toEqual(antes);
  });

  it("primero las que ya vio alguien o van a medias, en orden; aparte, las demás que deben algo", () => {
    const { pedidas, otras } = porCobrar(
      resumirMesas(
        tablero({
          comandas: [servida(1, 1, 100), servida(2, 2, 200), servida(3, 3, 300), servida(4, 4, 605)],
          llamadas: [llamada({ id: 6, mesa: 2, motivo: "cuenta", desde: aLas("19:25"), vista: true }), { ...CUENTA, vista: true }, llamada({ id: 5, mesa: 1 })],
          pagos: [{ id: "p1", mesa: 3, metodo: "efectivo", monto: 50, hora: aLas("19:15") }],
        }),
      ),
    );
    expect(pedidas.map((m) => m.numero)).toEqual([3, 4, 2]);
    expect(otras.map((m) => m.numero)).withContext("la 1 llamó al mesero, no pidió la cuenta; la 5 no debe nada").toEqual([1]);
  });

  it("la que acaban de pedir está en «Por atender», y no sale dos veces: tampoco si ya dieron una parte", () => {
    const pagos: Pago[] = [{ id: "p1", mesa: 4, metodo: "efectivo", monto: 100, hora: aLas("19:15") }];
    for (const dados of [[], pagos]) {
      const acaba = tablero({ comandas: [servida(1, 4, 605)], llamadas: [CUENTA], pagos: dados });
      expect(porAtender(acaba).map((p) => p.de)).toEqual([CUENTA]);
      expect(porCobrar(resumirMesas(acaba))).withContext(`${dados.length} pagos`).toEqual({ pedidas: [], otras: [] });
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

  it("si llega dos veces, porque falló el internet, la segunda no les quita nada a los otros renglones", () => {
    const quedan = corregir([...lineas, { ...lineas[0], itemId: 99 }], [0, 1, 2])!;
    expect(quedan.map((l) => l.qty)).toEqual([1, 2]);
    expect(corregir(quedan, [0, 1, 2])).toBeNull();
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
        llamadas: [llamada({ motivo: "cuenta" })],
      }),
    );
    expect(cuatro).toEqual(jasmine.objectContaining({ numero: 4, total: 420, falta: 420, aviso: "en cocina" }));
    expect(cinco).toEqual(jasmine.objectContaining({ numero: 5, total: 0, falta: 0, aviso: "pide la cuenta" }));
  });

  it("mientras no paga lo dice, pero si algo se enfría eso va primero", () => {
    const aviso = (comandas: Comanda[], llamadas: Llamada[]) => resumirMesas(tablero({ comandas, llamadas }))[0].aviso;
    const vista = llamada({ mesa: 4, motivo: "cuenta", vista: true });
    expect(aviso([servida(1, 4, 100)], [vista])).toBe("por cobrar");
    expect(aviso([servida(1, 4, 100), comanda({ id: 2, estado: "listo", partes: [parte("barra", "listo", AHORA)] })], [vista])).toBe("listo en barra");
    expect(aviso([], [llamada({ mesa: 4, motivo: "pagada", con: 605 })])).toBe("ya pagó");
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
