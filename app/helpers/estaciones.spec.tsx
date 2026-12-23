import { estacionesDe, lasDe, lugar } from "./estaciones";

const renglones = (...nombres: string[]) => nombres.map((name) => ({ name }));

describe("estacionesDe", () => {
  it("los cócteles y la Torre salen de la barra", () => {
    expect(estacionesDe("Cócteles · A las brisas")).toEqual(["barra"]);
    expect(estacionesDe("Entradas · Torre de mariscos")).toEqual(["barra"]);
  });

  it("las demás entradas y los platillos, de la cocina", () => {
    for (const nombre of ["Entradas · Empanada de camarón", "Aguachiles rojo y verde · Camarón rojo", "Mojarras · Frita", "Postres · Crepas"]) {
      expect(estacionesDe(nombre)).withContext(nombre).toEqual(["cocina"]);
    }
  });

  it("un paquete puede ser de las dos: el Cubetazo trae cócteles y también caldo", () => {
    expect(estacionesDe("Cubetazo · Cubetazo")).toEqual(["cocina", "barra"]);
    expect(estacionesDe("Giorgie Especial · Paquete Giorgie")).toEqual(["cocina", "barra"]);
  });

  it("lo que no conoce se queda en la cocina: ningún pedido se pierde", () => {
    expect(estacionesDe("Desayunos · Huevos rancheros")).toEqual(["cocina"]);
    expect(estacionesDe("Buffet")).toEqual(["cocina"]);
  });
});

describe("lasDe", () => {
  it("dice quién tiene algo que hacer, sin repetir", () => {
    expect(lasDe(renglones("Cócteles · Camarón", "Mojarras · Frita", "Cócteles · Pulpo"))).toEqual(["cocina", "barra"]);
    expect(lasDe(renglones("Cócteles · Camarón"))).toEqual(["barra"]);
    expect(lasDe([])).toEqual([]);
  });
});

describe("lugar", () => {
  it("se puede leer después de «en» y de «a»", () => {
    expect(lugar(["barra"])).toBe("la barra");
    expect(lugar(["cocina", "barra"])).toBe("cocina y barra");
  });
});
