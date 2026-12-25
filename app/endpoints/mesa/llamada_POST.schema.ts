// Lo llama la página de Cloudflare con JSON normal: { sucursal, mesa, codigo, motivo, como?, con? }.
// La revisión del cuerpo está en helpers/cuentaDelCliente (llamadaSchema).
// error: "invalido" (400), "mesa" (403), "servidor" (500)
export type OutputType = { ok: true };
