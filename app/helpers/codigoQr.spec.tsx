import { cartaDeMesa, dibujarQr } from "./codigoQr";

describe("cartaDeMesa", () => {
  it("lleva la sucursal, la mesa y su código, como los lee la página", () => {
    const direccion = new URL(cartaDeMesa("cubitos", { numero: 4, codigo: "ma2s3x" }));
    expect(direccion.pathname).toBe("/carta.html");
    expect(Object.fromEntries(direccion.searchParams)).toEqual({ sucursal: "cubitos", mesa: "4", codigo: "ma2s3x" });
  });
});

describe("dibujarQr", () => {
  const { lado, trazo } = dibujarQr(cartaDeMesa("plutarco", { numero: 12, codigo: "tpxr88" }));
  const barras = [...trazo.matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)].map((b) => b.slice(1).map(Number));

  it("todo el trazo son barras completas", () => {
    expect(barras.map(([x, y, largo, regreso]) => `M${x} ${y}h${largo}v1h-${regreso}z`).join("")).toBe(trazo);
    expect(barras.every(([, , largo, regreso]) => largo === regreso)).toBe(true);
  });

  it("deja 4 cuadritos en blanco alrededor: sin ese margen la cámara no lo encuentra", () => {
    expect(barras.every(([x, y, largo]) => x >= 4 && y >= 4 && x + largo <= lado - 4 && y < lado - 4)).toBe(true);
  });

  it("empieza con la esquina de un QR: una barra de 7", () => {
    expect(trazo.startsWith("M4 4h7v1h-7z")).toBe(true);
  });
});
