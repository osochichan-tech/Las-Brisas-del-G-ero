import { limpiarPase, enDosPartes, pantallasDe, puede, trabajaEn, type Aparato } from "./puestos";
import type { Accion } from "./tablero";

const mesero: Aparato = { puesto: "mesero", sucursal: "cubitos" };
const cocina: Aparato = { puesto: "cocina", sucursal: "cubitos" };
const barra: Aparato = { puesto: "barra", sucursal: "cubitos" };

const pago = "7b0e6c1e-3f7a-4d1b-9a55-1f0c2d3e4a5b";
const cobros: Accion[] = [
  { tipo: "pagar", id: pago, mesa: 1, metodo: "efectivo", monto: 100 },
  { tipo: "quitarPago", id: pago },
];
const yaEsta: Accion = { tipo: "parte", id: 1, estacion: "cocina", estado: "listo", de: "preparando" };
const todas: Accion[] = [
  { tipo: "confirmar", id: 1, confirmada: true },
  { tipo: "corregir", id: 1, cantidades: [1] },
  { tipo: "cancelar", id: 1, cancelada: true },
  { tipo: "atender", id: 1 },
  { tipo: "pedirCuenta", mesa: 1, pedida: true },
  ...cobros,
  { tipo: "parte", id: 1, estacion: "cocina", estado: "entregado", de: "listo" },
  yaEsta,
];

describe("pantallasDe", () => {
  it("la primera es la suya: ahí cae el aparato al vincularse", () => {
    expect(pantallasDe(mesero)[0]).toBe("/mesas");
    expect(pantallasDe(cocina)[0]).toBe("/cocina");
    expect(pantallasDe(barra)[0]).toBe("/barra");
  });

  it("la cocina y la barra ven nada más la suya", () => {
    expect(pantallasDe(cocina)).toEqual(["/cocina"]);
    expect(pantallasDe(barra)).toEqual(["/barra"]);
  });

  it("ningún aparato ve las ventas, los códigos QR ni los aparatos: eso es del dueño", () => {
    for (const ruta of ["/admin", "/mesas/qr", "/aparatos"] as const) {
      expect(pantallasDe("dueño")).withContext(ruta).toContain(ruta);
      for (const aparato of [mesero, cocina, barra]) expect(pantallasDe(aparato)).withContext(aparato.puesto).not.toContain(ruta);
    }
  });
});

describe("puede", () => {
  it("el dueño, todo y en las dos sucursales", () => {
    for (const accion of todas) {
      expect(puede("dueño", "cubitos", accion)).withContext(accion.tipo).toBeTrue();
      expect(puede("dueño", "plutarco", accion)).withContext(accion.tipo).toBeTrue();
    }
  });

  it("el mesero, todo lo de las mesas de su sucursal", () => {
    for (const accion of todas) expect(puede(mesero, "cubitos", accion)).withContext(accion.tipo).toBeTrue();
  });

  it("nadie toca nada de la otra sucursal", () => {
    for (const aparato of [mesero, cocina, barra]) {
      expect(trabajaEn(aparato, "plutarco")).withContext(aparato.puesto).toBeFalse();
      for (const accion of todas) expect(puede(aparato, "plutarco", accion)).withContext(`${aparato.puesto}, ${accion.tipo}`).toBeFalse();
    }
  });

  it("la cocina dice que ya está lo suyo, y lo puede deshacer", () => {
    expect(puede(cocina, "cubitos", yaEsta)).toBeTrue();
    expect(puede(cocina, "cubitos", { ...yaEsta, estado: "preparando", de: "listo" })).toBeTrue();
  });

  it("la cocina no confirma, no cancela, no entrega ni cobra", () => {
    for (const accion of todas.filter((a) => a !== yaEsta)) expect(puede(cocina, "cubitos", accion)).withContext(accion.tipo).toBeFalse();
    expect(puede(cocina, "cubitos", { ...yaEsta, estado: "listo", de: "entregado" })).withContext("regresar lo entregado").toBeFalse();
  });

  it("la cocina no marca lo de la barra, ni la barra lo de la cocina", () => {
    expect(puede(cocina, "cubitos", { ...yaEsta, estacion: "barra" })).toBeFalse();
    expect(puede(barra, "cubitos", yaEsta)).toBeFalse();
    expect(puede(barra, "cubitos", { ...yaEsta, estacion: "barra" })).toBeTrue();
  });
});

describe("quién cobra", () => {
  it("la barra también: hay quien prefiere pagar ahí", () => {
    for (const accion of cobros) expect(puede(barra, "cubitos", accion)).withContext(accion.tipo).toBeTrue();
  });

  it("pero nada más eso: no confirma, no corrige, no cancela ni entrega", () => {
    for (const accion of todas.filter((a) => !cobros.includes(a))) expect(puede(barra, "cubitos", accion)).withContext(accion.tipo).toBeFalse();
  });
});

describe("el pase para vincular", () => {
  it("da igual si lo teclean con espacios, guiones o mayúsculas", () => {
    for (const escrito of ["k7mp2x9q", "K7MP 2X9Q", " k7mp-2x9q ", "#k7mp2x9q"]) {
      expect(limpiarPase(escrito)).withContext(escrito).toBe("k7mp2x9q");
    }
  });

  it("se enseña en dos partes, para leerlo sin perderse", () => {
    expect(enDosPartes("k7mp2x9q")).toBe("k7mp 2x9q");
    expect(limpiarPase(enDosPartes("k7mp2x9q"))).toBe("k7mp2x9q");
  });
});
