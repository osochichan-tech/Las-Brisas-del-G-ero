// Cientos de acciones al azar, como un sábado con todo mundo tocando botones. Después de cada una tienen que quedar iguales:
//   · lo que la pantalla enseña al instante, sin esperar al servidor
//   · lo que guardó el servidor de verdad
//   · la muestra "Pedir desde la mesa"
// y el dinero tiene que cuadrar. Algunas llegan dos veces, como con mala señal: la segunda no debe cambiar nada. Uso: node azar.mjs [pasos en cada sucursal] [semilla]. Con la misma semilla pasa lo mismo.
import { randomUUID } from "node:crypto";
import { build } from "esbuild";
import superjson from "superjson";
import { sql } from "./aparatos.mjs";
import { api, BARRA, caja, COCINA, cuenta, descuadres, DUENO, enLa, limpia, MESERO, OTRA_BARRA, tablero, tel, toca, vinculado } from "./restaurante.mjs";

const PASOS = Number(process.argv[2] ?? 900); const SEMILLA = Number(process.argv[3] ?? Date.now() % 1_000_000);
const MESAS = [1, 2, 3]; // pocas, para que se estorben
// Si un paso tarda más de 10 segundos, algo se atoró: dice cuál fue, para poder repetirlo con la misma semilla
const vigia = {}; const inicio = Date.now();
setInterval(() => { for (const [sucursal, v] of Object.entries(vigia)) if (Date.now() - v.desde > 10_000) { console.log(`✗ ${sucursal} se atoró en el paso ${v.paso} (semilla ${SEMILLA}), a los ${Math.round((v.desde - inicio) / 1000)} s: ${JSON.stringify(v.que)}`); process.exit(1); } }, 1000).unref();
const PLATILLOS = [1, 13, 40, 97, 142]; // de cocina, de barra y de las dos
await build({
  stdin: { contents: `export { aplicar, resumirMesas } from "./app/helpers/tablero"; export { crearMundo } from "./app/helpers/restauranteDeMuestra"; export { cuentaDelCliente } from "./app/helpers/cuentaDelCliente";`, resolveDir: process.cwd() },
  bundle: true, platform: "node", format: "esm", outfile: "salida/azar.mjs", packages: "external", logLevel: "warning",
});
const { aplicar, crearMundo, cuentaDelCliente, resumirMesas } = await import("./salida/azar.mjs");

// Un tablero sin lo que siempre cambia: las horas, los números prestados y el orden en que llegaron
const porClave = (lista) => lista.map((x) => JSON.stringify(x)).sort();
const enLimpio = ({ comandas, llamadas, pagos, cobradas }) => ({
  comandas: porClave(comandas.map((c) => ({ id: c.id, mesa: c.mesa, estado: c.estado, total: c.total, pagada: c.pagada, confirmada: c.confirmada !== null, partes: c.partes.map((p) => [p.estacion, p.estado, p.lista !== null]), lineas: c.lineas.map((l) => [l.itemId, l.qty, l.price]) }))),
  llamadas: porClave(llamadas.map((l) => ({ mesa: l.mesa, motivo: l.motivo, vista: l.vista, como: l.como, con: l.con }))),
  pagos: porClave(pagos.map(({ id, mesa, metodo, monto }) => ({ id, mesa, metodo, monto }))),
  cobradas: cobradas.map((c) => [c.mesa, ...porClave(c.pagos.map(({ id, monto }) => ({ id, monto })))].join(" ")), // estas sí en orden
});
const talCual = ({ leido, ...resto }) => JSON.stringify(resto); // con todo y horas
function distinto(a, b) {
  for (const parte of Object.keys(a)) {
    const [una, otra] = [a[parte], b[parte]]; if (JSON.stringify(una) === JSON.stringify(otra)) continue;
    return `${parte}\n     uno:  ${una.filter((x) => !otra.includes(x)).join("\n           ") || "(nada más)"}\n     otro: ${otra.filter((x) => !una.includes(x)).join("\n           ") || "(nada más)"}${una.length === otra.length ? " (o en otro orden)" : ""}`;
  }
}

async function recorrer(sucursal, semilla, personal) {
  let n = semilla; // mulberry32: números al azar que se pueden repetir
  const azar = () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const uno = (lista) => lista[Math.floor(azar() * lista.length)]; const pasa = (deCadaCien) => azar() * 100 < deCadaCien; const entre = (a, b) => a + Math.floor(azar() * (b - a + 1));

  const mundo = crearMundo({ mesas: 7, abierto: false }); const enVivo = { publish: () => {} };
  const enLaMuestra = (accion, nombre) => mundo.pantalla.backend["admin/tablero_POST"]({ body: superjson.stringify({ sucursal, accion }) }, { realtime: enVivo, nombre });
  const comandas = []; const pagos = []; const llamadas = []; // todo lo que ha habido, aunque ya no se vea
  const cuantas = {}; let queda = await tablero(sucursal);

  /** Algo que se le puede ocurrir tocar a alguien, venga o no al caso. */
  function seLeOcurre(antes) {
    const vieja = pasa(12); const deAqui = vieja ? comandas : antes.comandas.map((c) => c.id); const id = uno(deAqui);
    const suya = antes.comandas.find((c) => c.id === id); const mesa = uno(MESAS); const falta = resumirMesas(antes).find((m) => m.numero === mesa)?.falta ?? 0;
    const opciones = [
      [14, () => ({ tipo: "confirmar", id, confirmada: pasa(85) })],
      [34, () => { const p = uno(suya?.partes ?? []) ?? { estacion: uno(["cocina", "barra"]), estado: uno(["preparando", "listo", "entregado"]) }; const de = pasa(94) ? p.estado : uno(["preparando", "listo", "entregado"]); const sigue = { preparando: "listo", listo: "entregado", entregado: "listo" }[de]; return { tipo: "parte", id, estacion: p.estacion, de, estado: pasa(85) ? sigue : uno(["preparando", "listo", "entregado"]) }; }],
      [6, () => ({ tipo: "corregir", id, cantidades: (suya?.lineas ?? [1]).map((l) => (pasa(40) ? 0 : (l.qty ?? 1) + entre(-1, 1))).map((q) => Math.max(0, q)) })],
      [6, () => ({ tipo: "cancelar", id, cancelada: pasa(60) })],
      [9, () => ({ tipo: "atender", id: pasa(85) ? uno(antes.llamadas)?.id : uno(llamadas) })],
      [7, () => ({ tipo: "pedirCuenta", mesa, pedida: pasa(75) })],
      [15, () => ({ tipo: "pagar", id: pasa(7) && pagos.length ? uno(pagos) : randomUUID(), mesa, metodo: uno(["efectivo", "terminal", "transferencia"]), monto: Math.max(1, uno([falta, falta, Math.ceil(falta / 2), Math.ceil(falta / 3), falta + entre(1, 300), entre(1, 400)])) })],
      [9, () => ({ tipo: "quitarPago", id: uno([antes.pagos, antes.cobradas.flatMap((c) => c.pagos), pagos.map((id) => ({ id }))].map(uno))?.id })],
    ];
    let suerte = azar() * opciones.reduce((s, [peso]) => s + peso, 0);
    const accion = opciones.find(([peso]) => (suerte -= peso) < 0)[1]();
    return "id" in accion && accion.id === undefined ? null : accion;
  }

  for (let paso = 1; paso <= PASOS; paso++) {
    const antes = queda; let que; let enPantalla = null; vigia[sucursal] = { paso, desde: Date.now() };

    if (pasa(16)) { // alguien pide desde su teléfono
      const mesa = uno(MESAS); vigia[sucursal].que = que = { pide: mesa };
      const lineas = [...new Set(Array.from({ length: entre(1, 3) }, () => uno(PLATILLOS)))].map((id) => ({ id, cantidad: entre(1, 3), tamano: null, opcion: null, nota: "" }));
      const r = await tel("pedido", { ...enLa(mesa, sucursal), folio: randomUUID(), lineas }); if (![200, 429].includes(r.status)) throw new Error(`pedido ${r.status}`); // 429: ya son muchas sin confirmar
      queda = await tablero(sucursal);
      if (r.status === 200) { const nueva = queda.comandas.find((c) => c.id === r.datos.pedido); comandas.push(nueva.id); mundo.tableros[sucursal] = { ...mundo.tableros[sucursal], comandas: [...mundo.tableros[sucursal].comandas, structuredClone(nueva)] }; }
    } else if (pasa(12)) { // o llama
      const como = uno([null, "efectivo", "terminal", "transferencia"]); const motivo = uno(["mesero", "cuenta", "cuenta"]);
      const llamada = { mesa: uno(MESAS), motivo, como: motivo === "cuenta" ? como : null, con: motivo === "cuenta" && como === "efectivo" ? uno([null, 500, 1000]) : null }; vigia[sucursal].que = que = { llama: llamada };
      const r = await tel("llamada", { ...enLa(llamada.mesa, sucursal), ...llamada }); if (r.status !== 200) throw new Error(`llamada ${r.status}`);
      mundo.llamar(sucursal, llamada); queda = await tablero(sucursal); llamadas.push(...queda.llamadas.map((l) => l.id).filter((id) => !llamadas.includes(id)));
    } else { // o alguien del restaurante toca un botón
      const accion = seLeOcurre(antes); if (!accion) continue;
      const [quien, nombre] = uno(personal); vigia[sucursal].que = que = { nombre, ...accion };
      const repetido = accion.tipo === "pagar" && pagos.includes(accion.id); // "Reintentar": aunque ya lo hayan quitado, no revive
      const { status, datos } = await toca(quien, accion, sucursal);
      if (![200, 403, 409].includes(status)) return { paso, semilla, que, falla: `el servidor contestó ${status} ${JSON.stringify(datos)}` };
      queda = status === 200 ? datos : await tablero(sucursal);
      if (accion.tipo === "pagar" && status === 200 && !repetido) pagos.push(accion.id);
      if (status === 200 && (accion.tipo === "corregir" || pasa(20))) { // corregir siempre: es la única que por sí sola no aguantaría repetirse
        const otra = await toca(quien, accion, sucursal); cuantas["llegó dos veces"] = (cuantas["llegó dos veces"] ?? 0) + 1;
        if (otra.status !== 200 || talCual(otra.datos) !== talCual(queda)) return { paso, semilla, que, falla: `llegó dos veces y la segunda cambió algo (${otra.status}): ${distinto(enLimpio(queda), enLimpio(await tablero(sucursal))) ?? "una hora"}` };
      }
      cuantas[`${accion.tipo} ${status}`] = (cuantas[`${accion.tipo} ${status}`] ?? 0) + 1;

      // La muestra usa sus propios números para las llamadas
      const llamada = accion.tipo === "atender" && antes.llamadas.find((l) => l.id === accion.id);
      const suya = accion.tipo !== "atender" ? accion : { ...accion, id: mundo.tableros[sucursal].llamadas.find((l) => l.mesa === llamada?.mesa && l.motivo === llamada?.motivo)?.id ?? 0 };
      if (status !== 403) { const dice = enLaMuestra(suya, nombre); if ((dice.error ?? null) !== (status === 409 ? datos.error : null)) return { paso, semilla, que, falla: `el servidor dijo «${datos.error ?? "sí"}» y la muestra «${dice.error ?? "sí"}»` }; }

      // La pantalla solo sabe de lo que tiene a la vista. Lo demás (una cuenta cerrada, una comanda que ya se fue) se lo manda el servidor
      const esta = (lista) => lista.some((x) => x.id === accion.id);
      const alaVista = { quitarPago: () => esta(antes.pagos), pagar: () => !repetido, atender: () => true, pedirCuenta: () => true }[accion.tipo] ?? (() => esta(antes.comandas));
      if (status === 200 && alaVista()) enPantalla = aplicar(antes, accion, new Date().toISOString());
      if (status !== 200) enPantalla = antes; // si dijo que no, nada cambió
    }

    const servidor = enLimpio(queda);
    const contraPantalla = enPantalla && distinto(enLimpio(enPantalla), servidor); if (contraPantalla) return { paso, semilla, que, falla: `la pantalla (uno) y el servidor (otro) no quedaron igual: ${contraPantalla}` };
    const contraMuestra = distinto(enLimpio(mundo.tableros[sucursal]), servidor); if (contraMuestra) return { paso, semilla, que, falla: `la muestra (uno) y el servidor (otro) no quedaron igual: ${contraMuestra}` };

    if (paso % 30 && paso !== PASOS) continue;
    const mal = await descuadres(); if (mal.length) return { paso, semilla, que, falla: `cuentas que no cuadran: ${JSON.stringify(mal)}` };
    const enCaja = ({ pagos }) => ({ caja: porClave(pagos.filter((p) => p.sucursal === sucursal).map(({ id, mesa, metodo, monto, cobradoPor, quitadoPor }) => ({ id, mesa, metodo, monto, cobradoPor, quitadoPor }))) });
    const contraCaja = distinto(enCaja(mundo.pantalla.backend["admin/caja_GET"]()), enCaja(await caja())); if (contraCaja) return { paso, semilla, que, falla: `la caja de la muestra (uno) y la del servidor (otro): ${contraCaja}` };
    for (const mesa of MESAS) { const [{ falta, lineas, pedida }, suya] = [cuentaDelCliente(queda, mesa, { banco: null, enLinea: false }), await cuenta(mesa, sucursal)]; if (JSON.stringify([falta, lineas, pedida]) !== JSON.stringify([suya.falta, suya.lineas, suya.pedida])) return { paso, semilla, que, falla: `el teléfono de la mesa ${mesa}: ${JSON.stringify(suya)}, y debería ser ${JSON.stringify({ falta, lineas, pedida })}` }; }
  }
  delete vigia[sucursal];
  return { semilla, cuantas, comandas: comandas.length, pagos: pagos.length };
}

await limpia();
const ROSA = await vinculado("mesero", "Teléfono de Rosa", "plutarco");
const dueno = [DUENO, "Dueño"];
const resultados = await Promise.all([
  recorrer("cubitos", SEMILLA, [dueno, dueno, [MESERO, "Teléfono de Juan"], [MESERO, "Teléfono de Juan"], [BARRA, "Tableta de la barra"], [COCINA, "Tableta de la cocina"]]),
  recorrer("plutarco", SEMILLA + 1, [dueno, dueno, [ROSA, "Teléfono de Rosa"], [ROSA, "Teléfono de Rosa"], [OTRA_BARRA, "Barra de Plutarco"]]),
]);
let mal = 0;
for (const [i, r] of resultados.entries()) {
  const donde = ["Cubitos", "Plutarco"][i];
  if (r.falla) { mal++; console.log(`✗ ${donde}, paso ${r.paso} (semilla ${SEMILLA}), ${JSON.stringify(r.que)}\n  ${r.falla}`); }
  else console.log(`✓ ${donde}: ${PASOS} pasos iguales en la pantalla, el servidor y la muestra (${r.comandas} comandas, ${r.pagos} pagos)\n    ${Object.entries(r.cuantas).sort().map(([k, v]) => `${k}: ${v}`).join(", ")}`);
}
console.log(mal ? `\n${mal} por corregir` : `\nTodo bien (semilla ${SEMILLA})`);
await sql.end(); process.exit(mal ? 1 : 0);
