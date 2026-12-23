import { opcionesDe } from "./opciones";

// Los mismos casos que prueba la página en pruebas/opciones-logica.mjs: si aquí
// se separaran distinto, el cliente vería un nombre y la cocina otro.
const nombres = (nombre: string, categoria: string, detalle: string | null = null) =>
  opcionesDe({ nombre, detalle }, { nombre: categoria })?.opciones.map((o) => o.nombre) ?? null;

describe("opcionesDe", () => {
  it("separa la preparación y repite lo que comparten", () => {
    expect(nombres("Tostada de pulpo a la diabla o a las brisas", "Tostadas")).toEqual([
      "Tostada de pulpo a la diabla",
      "Tostada de pulpo a las brisas",
    ]);
  });

  it("separa el ingrediente", () => {
    expect(nombres("Tostada de calamar, camarón o pulpo", "Tostadas")).toEqual([
      "Tostada de calamar",
      "Tostada de camarón",
      "Tostada de pulpo",
    ]);
  });

  it("usa la categoría como título cuando no comparten nada", () => {
    const opciones = opcionesDe({ nombre: "A la diabla, al mojo de ajo o empanizados", detalle: null }, { nombre: "Camarones" });
    expect(opciones?.titulo).toBe("Camarones");
    expect(opciones?.opciones.map((o) => o.texto)).toEqual(["A la diabla", "Al mojo de ajo", "Empanizados"]);
  });

  it("también lee las opciones del detalle", () => {
    expect(nombres("Crepas", "Postres", "Nutella, fresa o zarzamora")).toEqual([
      "Crepas: Nutella",
      "Crepas: fresa",
      "Crepas: zarzamora",
    ]);
  });

  it("no inventa opciones donde no hay", () => {
    expect(nombres("Empanada Brisas", "Entradas", "Camarón, jaiba y calamar")).toBeNull();
  });
});
