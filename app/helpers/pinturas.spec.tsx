import { loServido, pinturaDe } from "./pinturas";
import { totalDe, type LineaComanda } from "./comanda";
import { lasDe } from "./estaciones";
import type { Comanda, Parte } from "./tablero";

const renglon = (name: string): LineaComanda => ({ itemId: 1, name, size: null, price: 100, qty: 1, note: "" });
const comanda = (estado: Parte["estado"], ...nombres: string[]): Comanda => {
  const lineas = nombres.map(renglon);
  const partes = lasDe(lineas).map((estacion) => ({ estacion, estado, lista: null }));
  return { id: 1, mesa: 4, estado, partes, lineas, total: totalDe(lineas), pedida: "", confirmada: null, pagada: false };
};

describe("pinturaDe", () => {
  it("encuentra la de su sección, con o sin acentos", () => {
    expect(pinturaDe("Camarones · Al ajillo")).toBe("camarones");
    expect(pinturaDe("Cócteles · A las brisas")).toBe("cocteles");
    expect(pinturaDe("Atún · Sellado")).toBe("atun");
    expect(pinturaDe("Café · Americano")).toBe("cafe");
  });

  it("también cuando la sección tiene varias palabras", () => {
    expect(pinturaDe("Aguachiles rojo y verde · Camarón")).toBe("aguachiles");
    expect(pinturaDe("Arroz y/o espagueti · Paella")).toBe("arroz");
    expect(pinturaDe("Menú infantil · Pescaditos fritos")).toBe("infantil");
    expect(pinturaDe("Giorgie Especial · Giorgie Especial")).toBe("giorgie");
  });

  it("no pone ostiones a quien pidió una empanada: le toca lo primero que dice su nombre", () => {
    expect(pinturaDe("Entradas · Ostiones en su concha")).toBe("entradas");
    expect(pinturaDe("Entradas · Empanada de camarón")).toBe("camarones");
    expect(pinturaDe("Entradas · Tostada de camarón con pulpo")).toBe("camarones");
    expect(pinturaDe("Cremas · Salmón")).toBe("salmon");
    expect(pinturaDe("Cócteles · Ostión")).toBe("entradas");
    expect(pinturaDe("Entradas · Torre de mariscos")).toBe("torre");
  });

  it("las bebidas, según su sabor: la horchata no es roja", () => {
    expect(pinturaDe("Aguas · Jamaica")).toBe("aguas");
    expect(pinturaDe("Aguas · Horchata")).toBe("horchata");
    expect(pinturaDe("Aguas · Pepino con limón")).toBe("limonada");
    expect(pinturaDe("Aguas · Botella de agua natural")).toBe("agua");
    expect(pinturaDe("Malteadas · Vainilla")).toBe("malteada-vainilla");
    expect(pinturaDe("Micheladas · Clamato sin cerveza")).toBe("clamato");
    expect(pinturaDe("Micheladas · Preparado con camarón y/u ostión")).toBe("micheladas");
  });

  it("si nada le queda, una pila de platos", () => {
    expect(pinturaDe("Carnes · T-bone")).toBe("carnes");
    expect(pinturaDe("Carnes · Pechuga a la plancha")).toBe("platos");
    expect(pinturaDe("Postres · Plátanos fritos")).toBe("platos");
  });

  it("tampoco se pierde con una sección nueva o sin ella", () => {
    expect(pinturaDe("Desayunos · Huevos rancheros")).toBe("platos");
    expect(pinturaDe("Mixto de camarón")).toBe("camarones");
  });
});

describe("loServido", () => {
  it("solo cuenta lo que ya se entregó", () => {
    expect(loServido([comanda("preparando", "Pulpos · Al ajillo"), comanda("entregado", "Aguas · Horchata")])).toEqual(["horchata"]);
  });

  it("si la barra ya entregó y la cocina no, en la mesa solo está lo de la barra", () => {
    const mitad = comanda("entregado", "Mojarras · Frita", "Cócteles · Camarón");
    mitad.partes[0].estado = "preparando";
    expect(loServido([mitad])).toEqual(["cocteles"]);
  });

  it("una pintura por tipo y no más de tres: en la mesa no cabe más", () => {
    const todo = comanda("entregado", "Pulpos · Al ajillo", "Pulpos · Naturales", "Tacos · Camarón", "Caldos · Combinado", "Cerveza · Cerveza");
    expect(loServido([todo])).toEqual(["pulpos", "tacos", "caldos"]);
  });
});
