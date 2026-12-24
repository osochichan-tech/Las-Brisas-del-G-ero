import { armarLineas, enPartes, leerEnvio, totalDe, type PlatilloCarta } from "./comanda";

const linea = (cambios = {}) => ({ id: 1, tamano: null, opcion: null, cantidad: 2, nota: "", ...cambios });
const envio = (cambios = {}) =>
  JSON.stringify({
    sucursal: "cubitos",
    mesa: 4,
    codigo: "7kq2m",
    folio: "0b2e7c1e-6a43-4b52-9f0a-3d1f2c4b5a69",
    lineas: [linea()],
    ...cambios,
  });

describe("leerEnvio", () => {
  it("acepta un pedido bien hecho", () => {
    const leido = leerEnvio(envio({ lineas: [linea({ nota: "  sin cebolla " })] }));
    expect(leido?.mesa).toBe(4);
    expect(leido?.lineas[0].nota).toBe("sin cebolla");
  });

  it("tira lo que no pedimos: el precio que mande el teléfono no cuenta", () => {
    const leido = leerEnvio(envio({ lineas: [linea({ precio: 1 })] }));
    expect(Object.keys(leido!.lineas[0])).not.toContain("precio");
  });

  it("rechaza lo que no es un pedido nuestro", () => {
    const malos: Record<string, string> = {
      "no es JSON": "hola",
      vacío: "null",
      "mesa 0": envio({ mesa: 0 }),
      "mesa 100": envio({ mesa: 100 }),
      "otra sucursal": envio({ sucursal: "centro" }),
      "código raro": envio({ codigo: "AB 12" }),
      "folio inventado": envio({ folio: "123" }),
      "sin platillos": envio({ lineas: [] }),
      "demasiados renglones": envio({ lineas: Array(41).fill(linea()) }),
      "cero piezas": envio({ lineas: [linea({ cantidad: 0 })] }),
      "51 piezas": envio({ lineas: [linea({ cantidad: 51 })] }),
      "pieza y media": envio({ lineas: [linea({ cantidad: 1.5 })] }),
      "nota larguísima": envio({ lineas: [linea({ nota: "x".repeat(141) })] }),
    };
    for (const [caso, texto] of Object.entries(malos)) expect(leerEnvio(texto)).withContext(caso).toBeNull();
  });
});

describe("armarLineas", () => {
  const carta: PlatilloCarta[] = [
    { id: 1, nombre: "Empanada de camarón", detalle: "Por pieza", precios: [48], categorias: { nombre: "Entradas", tamanos: null } },
    { id: 2, nombre: "Camarón", detalle: null, precios: [105, 135, 175], categorias: { nombre: "Cócteles", tamanos: ["Chico", "Mediano", "Grande"] } },
    { id: 3, nombre: "Tostada de pulpo a la diabla o a las brisas", detalle: null, precios: [75], categorias: { nombre: "Tostadas", tamanos: null } },
  ];

  it("pone el nombre y el precio que dice la carta", () => {
    expect(armarLineas([linea({ nota: "sin cebolla" })], carta)).toEqual([
      { itemId: 1, name: "Entradas · Empanada de camarón", size: null, price: 48, qty: 2, note: "sin cebolla" },
    ]);
  });

  it("cobra el tamaño que pidieron", () => {
    expect(armarLineas([linea({ id: 2, tamano: "Grande" })], carta)?.[0]).toEqual(jasmine.objectContaining({ size: "Grande", price: 175 }));
  });

  it("escribe el platillo completo cuando había que escoger", () => {
    expect(armarLineas([linea({ id: 3, opcion: "A las brisas" })], carta)?.[0].name).toBe("Tostadas · Tostada de pulpo a las brisas");
  });

  it("regresa null si algo no coincide con la carta", () => {
    const casos: Record<string, object> = {
      "platillo que ya no existe": { id: 99 },
      "tamaño que no existe": { id: 2, tamano: "Jumbo" },
      "tamaño sin decir cuál": { id: 2 },
      "tamaño en un platillo que no lo tiene": { id: 1, tamano: "Grande" },
      "falta escoger la preparación": { id: 3 },
      "preparación que ya no hacen": { id: 3, opcion: "Al ajillo" },
      "opción en un platillo que no da a escoger": { id: 1, opcion: "A la diabla" },
    };
    for (const [caso, cambios] of Object.entries(casos)) {
      expect(armarLineas([linea(), linea(cambios)], carta)).withContext(caso).toBeNull();
    }
  });

  it("suma el total", () => {
    expect(totalDe(armarLineas([linea(), linea({ id: 2, tamano: "Chico", cantidad: 3 })], carta)!)).toBe(2 * 48 + 3 * 105);
  });
});

describe("enPartes", () => {
  it("separa la categoría del platillo", () => {
    expect(enPartes("Camarones · Al ajillo")).toEqual(["Camarones", "Al ajillo"]);
  });

  it("no repite la categoría cuando el platillo ya la dice", () => {
    expect(enPartes("Cerveza · Cerveza")).toEqual(["", "Cerveza"]);
    expect(enPartes("Refrescos · Refresco de 600 ml")).toEqual(["", "Refresco de 600 ml"]);
    expect(enPartes("Café · Capuchino")).toEqual(["Café", "Capuchino"]);
  });

  it("si no trae categoría, todo es platillo", () => {
    expect(enPartes("Buffet")).toEqual(["", "Buffet"]);
  });
});
