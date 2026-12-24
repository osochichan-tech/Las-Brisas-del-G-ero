import { queSuena } from "./timbre";

describe("queSuena", () => {
  it("al abrir la pantalla no suena nada, aunque haya cosas pendientes", () => {
    expect(queSuena(undefined, ["nueva-1", "llamada-3"])).toBeNull();
  });

  it("suena lo que acaba de llegar, no lo que ya estaba", () => {
    expect(queSuena(["nueva-1"], ["nueva-1", "lista-7"])).toBe("lista");
    expect(queSuena(["nueva-1"], ["nueva-1"])).toBeNull();
  });

  it("si llegan varias a la vez, suena la más urgente", () => {
    expect(queSuena([], ["nueva-1", "lista-2", "llamada-3"])).toBe("llamada");
    expect(queSuena([], ["nueva-1", "cuenta-4", "lista-2"])).toBe("cuenta");
    expect(queSuena([], ["nueva-1", "lista-2"])).toBe("lista");
  });

  it("cuando se atiende algo, no suena", () => {
    expect(queSuena(["llamada-3", "nueva-1"], ["nueva-1"])).toBeNull();
  });

  it("una comanda que pasa de nueva a lista vuelve a sonar: ya es otra cosa que hacer", () => {
    expect(queSuena(["nueva-7"], ["lista-7"])).toBe("lista");
  });
});
