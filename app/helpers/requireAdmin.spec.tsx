import { requireAdmin } from "./requireAdmin";
import { requirePersonal } from "./requirePersonal";

// Sec-Fetch-Site lo escribe el navegador y ninguna página lo puede cambiar: dice de dónde salió la petición
const desde = (sitio: string) =>
  new Request("https://las-brisas.example/_api/admin/tablero", { method: "POST", headers: { "sec-fetch-site": sitio } });

describe("Órdenes que llegan desde otra página", () => {
  it("se rechazan antes de ver quién es, aunque el navegador haya mandado su sesión", async () => {
    expect((await requireAdmin(desde("cross-site"))).response?.status).toBe(403);
    expect((await requirePersonal(desde("cross-site"))).response?.status).toBe(403);
  });

  it("las de la propia app sí se atienden: sin sesión, piden entrar", async () => {
    expect((await requireAdmin(desde("same-origin"))).response?.status).toBe(401);
    expect((await requirePersonal(desde("same-origin"))).response?.status).toBe(401);
  });
});
