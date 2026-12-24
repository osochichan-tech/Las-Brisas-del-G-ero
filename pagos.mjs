// Los pagos en la base de datos, por los mismos endpoints que usan el teléfono y las pantallas.
//   node pagos.mjs
import { randomUUID } from "node:crypto";
import superjson from "superjson";
import { LAB, sql } from "./aparatos.mjs";
import { DUENO, MESERO, BARRA, COCINA, OTRA_BARRA, NADIE, api, toca, tablero, caja, paga, quita, YA_HAY_OTRA_CUENTA, YA_PASO_RATO, enLa, tel, cuenta, llama, TORRE, CERVEZA, EMPANADA, pide, parte, sirve, comio, limpia, pagosDe, descuadres } from "./restaurante.mjs";

let mal = 0;
const ver = (bien, que) => { if (!bien) mal++; console.log(`${bien ? "✓" : "✗"} ${que}`); };
const igual = (hay, espero, que) => {
  const [a, b] = [hay, espero].map((x) => JSON.stringify(x));
  ver(a === b, a === b ? que : `${que}\n      hay:    ${a}\n      espero: ${b}`);
};
const titulo = (texto) => console.log(`\n${texto}`);
const veces = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => f(i)));

/** El dinero cuadra: en cada cuenta cerrada, lo que se pagó es exactamente lo que se pidió. */
async function cuadra(cuando) {
  const mal = await descuadres();
  ver(mal.length === 0, `el dinero cuadra ${cuando}${mal.length ? " " + JSON.stringify(mal.slice(0, 3)) : ""}`);
}

// =============================================================================

titulo("1. Cobrar cierra la cuenta");
{
  await limpia();
  const [a, b] = [await comio(4, [TORRE, 1]), await comio(4, [CERVEZA, 3])];
  await comio(5, [EMPANADA, 1]);
  await llama(4, "cuenta", { como: "efectivo", con: 700 });
  const [pedida] = (await tablero()).llamadas;
  igual([pedida.mesa, pedida.motivo, pedida.vista, pedida.como, pedida.con], [4, "cuenta", false, "efectivo", 700], "la cuenta llega a la barra y dice con cuánto van a pagar");

  const pago = paga(4, a.total + b.total);
  const { status, datos } = await toca(BARRA, pago);
  igual([status, datos.comandas.map((c) => c.mesa), datos.llamadas.length, datos.pagos.length], [200, [5], 0, 0], "la mesa queda libre, y la otra sigue debiendo");
  igual(datos.cobradas.map((c) => [c.mesa, c.pagos.map((p) => [p.id, p.metodo, p.monto])]), [[4, [[pago.id, "efectivo", 404]]]], "y sale en «Ya pagaron»");

  const [fila] = await pagosDe(4);
  const [{ horas }] = await sql`select count(distinct h)::int as horas from (select paid_at h from orders where id in ${sql([a.id, b.id])} union all select atendida_at from llamadas union all select cerrado_at from pagos) x`;
  igual([fila.monto, fila.cobrado_por, horas], [404, "Tableta de la barra", 1], "en la base: cuánto, quién lo cobró, y todo se cerró con la misma hora");
  await cuadra("al cobrar");
}

titulo("2. Pagan entre varios");
{
  await limpia();
  await comio(2, [TORRE, 1], [CERVEZA, 2]); // $356
  await toca(MESERO, paga(2, 120, "terminal"));
  const { datos: uno } = await toca(BARRA, paga(2, 100, "transferencia"));
  igual([uno.comandas.length, uno.pagos.map((p) => [p.metodo, p.monto]), uno.cobradas.length], [1, [["terminal", 120], ["transferencia", 100]], 0], "con dos pagos la cuenta sigue abierta");
  igual([(await cuenta(2)).falta, (await cuenta(2)).pagado], [136, 220], "el teléfono ve cuánto falta");
  const { datos: todos } = await toca(MESERO, paga(2, 500));
  igual([todos.comandas.length, todos.pagos.length, todos.cobradas[0].pagos.map((p) => p.monto)], [0, 0, [120, 100, 136]], "el último la cierra, y nadie paga de más aunque la pantalla mande $500");
  igual((await pagosDe(2)).map((p) => p.cobrado_por), ["Teléfono de Juan", "Tableta de la barra", "Teléfono de Juan"], "cada pago dice quién lo recibió");
  await cuadra("entre varios");
}

titulo("3. El mismo pago, mandado varias veces");
{
  await limpia();
  await comio(1, [CERVEZA, 2]);
  const pago = paga(1, 96);
  const respuestas = await veces(6, () => toca(MESERO, pago));
  igual([respuestas.map((r) => r.status), (await pagosDe(1)).length], [[200, 200, 200, 200, 200, 200], 1], "seis veces al mismo tiempo: se guarda una");
  await toca(MESERO, quita(pago.id));
  const { status } = await toca(MESERO, pago); // un reintento que venía atrasado
  const [fila] = await pagosDe(1);
  igual([status, fila.quitado, (await tablero()).comandas.length], [200, true, 1], "si ya lo habían quitado, un reintento atrasado no lo revive ni cierra la cuenta, y no sale como error");
  await cuadra("con repetidos");
}

titulo("4. Cobran la misma mesa a la vez");
{
  await limpia();
  let bien = 0;
  for (let vuelta = 0; vuelta < 12; vuelta++) {
    await comio(3, [TORRE, 1]);
    await Promise.all([MESERO, BARRA, DUENO].map((quien) => toca(quien, paga(3, 260))));
    if ((await pagosDe(3)).length === vuelta + 1) bien++;
  }
  igual(bien, 12, "el mesero, la barra y el dueño, al mismo tiempo: se anota uno solo (12 vueltas)");
  await comio(3, [TORRE, 1], [CERVEZA, 2]); // $356
  await veces(5, () => toca(BARRA, paga(3, 100)));
  const ultimos = (await pagosDe(3)).slice(12).map((p) => p.monto).sort((a, b) => a - b);
  igual(ultimos, [56, 100, 100, 100], "cinco personas dan $100 a la vez y faltaban $356: entran tres completos y uno de $56");
  await cuadra("aunque cobren a la vez");
}

titulo("5. Pasa algo justo cuando la están cobrando");
{
  await limpia();
  let libres = 0;
  for (let vuelta = 0; vuelta < 12; vuelta++) {
    const { total } = await comio(6, [CERVEZA, 1]);
    const [, nuevo] = await Promise.all([toca(BARRA, paga(6, total)), pide(6, [EMPANADA, 1])]);
    const [{ pagada }] = await sql`select paid_at is not null as pagada from orders where id = ${nuevo.id}`;
    if (!pagada) libres++;
    await sirve(nuevo);
    await toca(BARRA, paga(6, 48)); // lo que llegó después también se cobra
  }
  ver(libres === 12, `llega otro pedido: queda por cobrar y no se da por pagado (${libres} de 12)`);
  for (let vuelta = 0; vuelta < 12; vuelta++) {
    const { id } = await comio(7, [CERVEZA, 3]);
    await Promise.all([toca(BARRA, paga(7, 144)), toca(MESERO, { tipo: "corregir", id, cantidades: [2] })]);
  }
  igual((await tablero()).comandas.filter((c) => c.mesa === 7).length, 0, "el mesero corrige la comanda al mismo tiempo: la cuenta se cierra igual");
  await cuadra("aunque pidan o corrijan mientras se cobra");
}

titulo("6. Deshacer un cobro");
{
  await limpia();
  const [a, b] = [await comio(4, [TORRE, 1]), await comio(4, [CERVEZA, 2])]; // $356
  await llama(4, "cuenta", { como: "efectivo", con: 400 });
  const [{ id: llamada }] = (await tablero()).llamadas;
  const [primero, ultimo] = [paga(4, 156, "terminal"), paga(4, 200)];
  await toca(BARRA, primero);
  await toca(BARRA, ultimo);
  const { status, datos } = await toca(MESERO, quita(ultimo.id));
  igual([status, datos.comandas.map((c) => [c.id, c.pagada]), datos.pagos.map((p) => p.id), datos.cobradas.length], [200, [[a.id, false], [b.id, false]], [primero.id], 0], "regresan las comandas y lo que habían dado los demás");
  igual(datos.llamadas.map((l) => [l.id, l.como, l.con]), [[llamada, "efectivo", 400]], "y la cuenta que habían pedido, con lo que dijeron");
  igual((await pagosDe(4)).map((p) => [p.monto, p.cerrado, p.quitado, p.quitado_por]), [[156, false, false, null], [200, false, true, "Teléfono de Juan"]], "el pago quitado no se borra: queda marcado, con quién lo quitó");
  await toca(MESERO, quita(ultimo.id));
  igual((await tablero()).pagos.length, 1, "quitarlo dos veces no hace nada más");
  await toca(BARRA, paga(4, 200, "transferencia"));
  igual((await tablero()).cobradas[0]?.pagos.map((p) => p.metodo), ["terminal", "transferencia"], "se vuelve a cobrar con la forma correcta");

  const otra = await comio(5, [CERVEZA, 1]);
  await llama(5, "cuenta", { como: "efectivo" });
  const suyo = paga(5, 48);
  await toca(BARRA, suyo);
  await llama(5, "cuenta", { como: "terminal" });
  const { status: abrio, datos: abierta } = await toca(BARRA, quita(suyo.id));
  igual([abrio, abierta.comandas.map((c) => c.id), abierta.llamadas.map((l) => l.como)], [200, [otra.id], ["terminal"]], "si mientras tanto volvieron a pedir la cuenta, se queda lo último que dijeron");
  await toca(BARRA, paga(5, 48));

  const { id } = await comio(6, [CERVEZA, 3]); // $144
  const [sobra, justo] = [paga(6, 60), paga(6, 48)];
  await toca(BARRA, sobra); await toca(BARRA, justo);
  await toca(MESERO, { tipo: "corregir", id, cantidades: [1] });
  igual((await cuenta(6)).falta, 0, "si ya dieron de más, al cliente no se le cobra");
  igual((await toca(BARRA, quita(sobra.id))).datos.cobradas[0].pagos.map((p) => p.id), [justo.id], "y al regresarles lo que sobra la cuenta se cierra con lo demás");
  await cuadra("después de deshacer");
}

titulo("7. Cuando ya no se puede deshacer");
{
  await limpia();
  await comio(4, [TORRE, 1]);
  const pago = paga(4, 260);
  await toca(BARRA, pago);
  const { id: deOtros } = await pide(4, [CERVEZA, 1]);
  for (const [quien, nombre] of [[BARRA, "la barra"], [DUENO, "el dueño"]]) {
    const { status, datos } = await toca(quien, quita(pago.id));
    igual([status, datos.error], [409, YA_HAY_OTRA_CUENTA], `si en la mesa ya hay otra cuenta, ${nombre} no la puede abrir`);
  }
  igual([(await pagosDe(4))[0].quitado, (await tablero()).comandas.map((c) => c.id)], [false, [deOtros]], "y no se movió nada");
  await toca(MESERO, { tipo: "cancelar", id: deOtros, cancelada: true });

  await sql`update orders set paid_at = paid_at - interval '15 minutes' where paid_at is not null`;
  await sql`update pagos set cerrado_at = cerrado_at - interval '15 minutes'`;
  for (const [quien, nombre] of [[BARRA, "la barra"], [MESERO, "el mesero"]]) {
    const { status, datos } = await toca(quien, quita(pago.id));
    igual([status, datos.error], [409, YA_PASO_RATO], `a los 15 minutos ${nombre} ya no puede`);
  }
  const { status, datos } = await toca(DUENO, quita(pago.id));
  igual([status, datos.comandas.length], [200, 1], "el dueño sí");

  const enlinea = randomUUID();
  await toca(BARRA, paga(4, 260, "terminal", enlinea));
  await sql`update pagos set metodo = 'enlinea' where id = ${enlinea}`; // como quedaría si lo confirmara la empresa de cobros
  await toca(DUENO, quita(enlinea));
  igual((await pagosDe(4)).filter((p) => p.id === enlinea).map((p) => [p.cerrado, p.quitado]), [[true, false]], "lo que pagaron en línea no se quita desde aquí");
  await cuadra("cuando no se puede deshacer");

  await limpia();
  await comio(1, [CERVEZA, 1]); await comio(2, [CERVEZA, 2]);
  const [uno, dos] = [paga(1, 48), paga(2, 96)];
  await toca(BARRA, uno); await toca(BARRA, dos);
  const hora = new Date(); // las dos se cerraron en el mismo milisegundo
  await sql`update orders set paid_at = ${hora}`; await sql`update pagos set cerrado_at = ${hora}`;
  igual((await tablero()).cobradas.map((c) => [c.mesa, c.pagos.length]).sort(), [[1, 1], [2, 1]], "dos mesas cobradas en el mismo instante son dos cuentas");
  const { datos: sola } = await toca(BARRA, quita(uno.id));
  igual([sola.comandas.map((c) => c.mesa), sola.cobradas.map((c) => c.mesa)], [[1], [2]], "y deshacer una no abre la otra");
}

titulo("8. Pagan antes de que les lleven todo");
{
  await limpia();
  const { id } = await pide(5, [TORRE, 1]);
  await toca(MESERO, { tipo: "confirmar", id, confirmada: true });
  const { datos } = await toca(MESERO, paga(5, 260));
  igual([datos.comandas.map((c) => [c.id, c.estado, c.pagada]), datos.cobradas.length], [[[id, "preparando", true]], 1], "la barra no pierde la comanda");
  await toca(MESERO, { tipo: "corregir", id, cantidades: [4] });
  await toca(MESERO, { tipo: "cancelar", id, cancelada: true });
  igual((await sql`select total, status from orders where id = ${id}`)[0], { total: 260, status: "preparando" }, "lo pagado ya no se corrige ni se cancela");
  await toca(BARRA, parte(id, "barra", "preparando", "listo"));
  igual((await toca(MESERO, parte(id, "barra", "listo", "entregado"))).datos.comandas.length, 0, "se va cuando la entregan");
  igual((await toca(MESERO, parte(id, "barra", "entregado", "listo"))).datos.comandas.map((c) => [c.estado, c.pagada]), [["listo", true]], "«Deshacer» la entrega la regresa, y sigue pagada");
  await cuadra("si pagan antes");
}

titulo("9. Corrigen o cancelan cuando ya dieron algo");
{
  await limpia();
  const { id } = await comio(1, [CERVEZA, 3]);
  await llama(1, "cuenta");
  await toca(BARRA, paga(1, 96));
  const { datos } = await toca(MESERO, { tipo: "corregir", id, cantidades: [2] });
  igual([datos.comandas.length, datos.llamadas.length, datos.cobradas.length, (await sql`select total from orders where id = ${id}`)[0].total], [0, 0, 1, 96], "si con lo que dieron ya alcanza, la cuenta se cierra sola");

  const otra = await comio(2, [CERVEZA, 2]);
  const pago = paga(2, 50);
  await toca(BARRA, pago);
  await toca(MESERO, { tipo: "cancelar", id: otra.id, cancelada: true });
  const { pagos, comandas } = await tablero();
  igual([comandas.length, pagos.map((p) => [p.mesa, p.monto])], [0, [[2, 50]]], "si cancelan todo, lo que dieron no se pierde de vista: hay que regresárselo");
  igual((await cuenta(2)).falta, 0, "y al cliente no se le cobra nada");
  await toca(MESERO, { tipo: "cancelar", id: otra.id, cancelada: false });
  igual((await cuenta(2)).falta, 46, "si se arrepienten de cancelar, falta lo que faltaba");
  await cuadra("al corregir y cancelar");
}

titulo("10. La cuenta en el teléfono");
{
  await limpia();
  igual(await cuenta(3), { falta: 0, pagado: 0, lineas: [], pedida: null, transferencia: null, enLinea: false }, "recién sentados: no deben nada");
  const { folio } = await comio(3, [TORRE, 1], [CERVEZA, 1]);
  await comio(3, [CERVEZA, 2]);
  const { falta, lineas } = await cuenta(3);
  igual([falta, lineas.map((l) => [l.cantidad, l.nombre])], [404, [[1, "Entradas · Torre de mariscos"], [3, "Cerveza · Cerveza"]]], "junta lo de toda la mesa");
  igual((await tel(`estado?folios=${folio}`)).datos.pedidos[0].pagada, false, "la comanda todavía no está pagada");
  await llama(3, "cuenta", { como: "terminal" });
  igual((await cuenta(3)).pedida, { como: "terminal", con: null }, "ya la pidió");
  await toca(MESERO, paga(3, 404, "terminal"));
  for (const mesa of [1, 2, 4, 5, 6, 7]) { await comio(mesa, [CERVEZA, 1]); await toca(BARRA, paga(mesa, 48)); }
  igual([(await cuenta(3)).falta, (await cuenta(3)).pagado], [0, 404], "ya pagada, aunque después hayan cobrado otras seis mesas");
  igual((await tablero()).cobradas.map((c) => c.mesa), [7, 6, 5, 4, 2], "la barra ve las últimas cinco, la más reciente primero");
  igual((await tel(`estado?folios=${folio}`)).datos.pedidos[0].pagada, true, "y la comanda también lo dice");
  await pide(3, [EMPANADA, 1]);
  igual([(await cuenta(3)).falta, (await cuenta(3)).pagado], [48, 0], "si vuelven a pedir, no se les junta con lo de antes");

  const { codigo, ...sinCodigo } = enLa(3);
  igual(await tel(`cuenta?${new URLSearchParams({ ...sinCodigo, codigo: "zzzzzz" })}`), { status: 403, datos: { error: "mesa" } }, "con otro código no se ve nada");
  igual(await tel(`cuenta?${new URLSearchParams(sinCodigo)}`), { status: 400, datos: { error: "invalido" } }, "ni sin código");
  igual((await tel(`cuenta?${new URLSearchParams(enLa(3))}`, undefined, "https://otra-pagina.com")).status, 403, "ni desde otra página");
}

titulo("11. Pedir la cuenta");
{
  await limpia();
  await comio(4, [TORRE, 1]);
  await llama(4, "cuenta", { como: "efectivo", con: 300 });
  await sql`update llamadas set created_at = created_at - interval '5 minutes'`;
  const [antes] = (await tablero()).llamadas;
  await toca(MESERO, { tipo: "atender", id: antes.id });
  igual((await tablero()).llamadas.map((l) => [l.id, l.vista]), [[antes.id, true]], "«Ya voy» no la quita: espera en la barra hasta que paguen");
  await llama(4, "cuenta", { como: "terminal" });
  igual((await tablero()).llamadas.map((l) => [l.id, l.vista, l.como, l.con, l.desde]), [[antes.id, false, "terminal", null, antes.desde]], "si cambian de idea vuelve a avisar, con lo nuevo y sin perder su lugar en la fila");
  igual([(await llama(4, "cuenta")).status, (await tablero()).llamadas.length], [200, 1], "la carta de antes, que no dice cómo, también sirve");
  igual([(await llama(4, "cuenta", { como: "enlinea" })).status, (await llama(4, "pagada")).status], [400, 400], "un teléfono no puede decir que ya pagó");

  await llama(4, "mesero");
  const mesero = (await tablero()).llamadas.find((l) => l.motivo === "mesero");
  await toca(MESERO, { tipo: "atender", id: mesero.id });
  igual((await tablero()).llamadas.map((l) => l.motivo), ["cuenta"], "«Ya voy» sí quita a quien solo llamaba al mesero");

  await comio(5, [CERVEZA, 1]);
  const { datos: mandada } = await toca(MESERO, { tipo: "pedirCuenta", mesa: 5, pedida: true });
  const suya = mandada.llamadas.find((l) => l.mesa === 5);
  ver(suya?.id > 0 && suya.vista, "el mesero la puede mandar a la barra si se la piden de palabra");
  igual((await toca(MESERO, { tipo: "pedirCuenta", mesa: 5, pedida: false })).datos.llamadas.filter((l) => l.mesa === 5).length, 0, "y arrepentirse");
  await llama(5, "cuenta");
  await sql`update llamadas set created_at = created_at - interval '1 day' where atendida_at is null`;
  igual((await tablero()).llamadas, [], "las llamadas de ayer ya no salen");
  const { status, datos: hoy } = await toca(MESERO, { tipo: "pedirCuenta", mesa: 5, pedida: true });
  igual([status, hoy.llamadas.map((l) => [l.mesa, l.motivo, l.vista])], [200, [[5, "cuenta", true]]], "la que ayer se quedó sin atender no estorba para pedirla hoy");
  await toca(MESERO, { tipo: "pedirCuenta", mesa: 6, pedida: true });
  igual((await tablero()).llamadas.filter((l) => l.mesa === 6).length, 0, "pero no la de una mesa que no debe nada");

  let bien = 0; // si cada quien aparta las cosas en distinto orden, los dos se quedan esperando al otro
  for (let i = 0; i < 24; i++) {
    await sql`truncate llamadas`;
    const alPocoRato = new Promise((r) => setTimeout(r, i % 8)); // para caer en distintos momentos
    const [a, b] = await Promise.all([toca(MESERO, { tipo: "pedirCuenta", mesa: 5, pedida: true }), alPocoRato.then(() => llama(5, "cuenta", { como: "terminal" }))]);
    if (a.status === 200 && b.status === 200 && (await tablero()).llamadas.length === 1) bien++;
  }
  igual(bien, 24, "el mesero la manda a la barra justo cuando el cliente la pide: ninguno estorba al otro");
}

titulo("12. Quién puede qué");
{
  await limpia();
  await comio(4, [TORRE, 1]);
  const enPlutarco = await pide(9, [TORRE, 1]).catch(() => null); // la 9 no existe en Cubitos
  igual(enPlutarco, null, "una mesa que no existe no puede pedir");
  const casos = [
    ["la cocina no cobra", COCINA, paga(4, 10), 403],
    ["ni quita pagos", COCINA, quita(randomUUID()), 403],
    ["ni manda cuentas", COCINA, { tipo: "pedirCuenta", mesa: 4, pedida: true }, 403],
    ["la barra de Plutarco no cobra en Cubitos", OTRA_BARRA, paga(4, 10), 403],
    ["sin vincular, nada", NADIE, paga(4, 10), 401],
    ["un aparato no puede anotar un pago en línea", BARRA, paga(4, 10, "enlinea"), 400],
    ["ni cantidades raras", BARRA, paga(4, 0), 400],
    ["ni negativas", BARRA, paga(4, -50), 400],
    ["ni con centavos", BARRA, paga(4, 10.5), 400],
    ["ni de cien mil para arriba", BARRA, paga(4, 100_001), 400],
    ["ni con un número de pago inventado a mano", BARRA, paga(4, 10, "efectivo", "1"), 400],
  ];
  for (const [que, quien, accion, status] of casos) igual((await toca(quien, accion)).status, status, que);
  igual((await api(BARRA, "POST", "admin/tablero", { sucursal: "cubitos", accion: paga(4, 10) }, { "sec-fetch-site": "cross-site" })).status, 403, "ni otra página, aunque la abran en la tableta");
  igual((await pagosDe(4)).length, 0, "y no se anotó nada");
  for (const [nombre, quien] of [["el mesero", MESERO], ["la barra", BARRA], ["la cocina", COCINA], ["alguien sin cuenta", NADIE]]) {
    const leer = await api(quien, "GET", "admin/caja");
    const cambiar = await api(quien, "POST", "admin/caja", { banco: { banco: "Otro", clabe: "032180000118359719", titular: "Quien sea" } });
    igual([leer.status, cambiar.status], [401, 401], `${nombre} no ve la caja ni cambia la cuenta de banco`);
  }

  const { id } = (await tel("pedido", { ...enLa(9, "plutarco"), folio: randomUUID(), lineas: [{ id: TORRE, cantidad: 1, tamano: null, opcion: null, nota: "" }] })).datos;
  const suyo = paga(9, 260);
  await toca(OTRA_BARRA, suyo, "plutarco");
  await toca(BARRA, quita(suyo.id));
  igual((await tablero("plutarco")).cobradas.map((c) => c.pagos[0].id), [suyo.id], "desde Cubitos no se quita un pago de Plutarco");
  igual((await tablero()).cobradas, [], "ni se ve");

  const { id: deMesa } = await pide(6, [CERVEZA, 1]);
  await api(DUENO, "POST", "admin/update", { kind: "order", id: deMesa, status: "cancelado" });
  igual((await sql`select status from orders where id = ${deMesa}`)[0].status, "nuevo", "la lista de pedidos del panel no mueve las comandas de las mesas: esas tienen sus reglas");

  const oye = async (quien) => (await api(quien, "POST", "_realtime/token", {})).datos.token.split(" ").filter((canal) => /caja|tablero/.test(canal)).sort();
  igual([await oye(DUENO), await oye(BARRA)], [["q:admin-caja", "q:tablero:cubitos", "q:tablero:plutarco"], ["q:tablero:cubitos"]], "los avisos de la caja nada más los recibe el dueño");
}

titulo("13. La cuenta de banco");
{
  await limpia();
  await comio(4, [TORRE, 1]);
  const cambiar = (banco) => api(DUENO, "POST", "admin/caja", { banco });
  igual((await cambiar({ banco: "Banco de prueba", clabe: "032180000118359718", titular: "Marisquería" })).status, 400, "una CLABE con un número mal no se guarda");
  igual((await caja()).banco, null, "y sigue sin haber");
  igual((await cambiar({ banco: " Banco de prueba ", clabe: "032 180 00011835971 9", titular: "Marisquería" })).status, 200, "bien escrita sí, aunque traiga espacios");
  const BANCO = { banco: "Banco de prueba", clabe: "032180000118359719", titular: "Marisquería" };
  igual([(await caja()).banco, (await cuenta(4)).transferencia], [BANCO, BANCO], "la ven el dueño y el cliente");
  await cambiar({ ...BANCO, titular: "Otro nombre" });
  igual([(await caja()).banco.titular, (await sql`select count(*)::int as n from cuenta_banco`)[0].n], ["Otro nombre", 1], "al cambiarla se reemplaza: siempre hay una");
  await cambiar(null);
  igual([(await caja()).banco, (await cuenta(4)).transferencia], [null, null], "y se puede dejar de ofrecer");
}

titulo("14. La caja del dueño");
{
  await limpia();
  await comio(4, [TORRE, 1], [CERVEZA, 1]); // $308
  const [mal, bien] = [paga(4, 100), paga(4, 100, "terminal")];
  await toca(MESERO, mal); await toca(BARRA, quita(mal.id)); await toca(BARRA, bien); await toca(DUENO, paga(4, 208, "transferencia"));
  await tel("pedido", { ...enLa(12, "plutarco"), folio: randomUUID(), lineas: [{ id: TORRE, cantidad: 1, tamano: null, opcion: null, nota: "" }] });
  await toca(OTRA_BARRA, paga(12, 260), "plutarco");
  const { pagos } = await caja();
  igual(
    pagos.map((p) => [p.sucursal, p.mesa, p.metodo, p.monto, p.cobradoPor, p.quitadoPor]),
    [
      ["plutarco", 12, "efectivo", 260, "Barra de Plutarco", null],
      ["cubitos", 4, "transferencia", 208, "Dueño", null],
      ["cubitos", 4, "terminal", 100, "Tableta de la barra", null],
      ["cubitos", 4, "efectivo", 100, "Teléfono de Juan", "Tableta de la barra"],
    ],
    "todo lo de hoy, lo más nuevo primero, con quién cobró y quién quitó",
  );
  await sql`update pagos set created_at = created_at - interval '1 day', cerrado_at = cerrado_at - interval '1 day'`;
  await sql`update orders set created_at = created_at - interval '1 day', paid_at = paid_at - interval '1 day'`;
  igual([(await caja()).pagos.length, (await tablero()).cobradas.length, (await cuenta(4)).pagado], [0, 0, 0], "mañana empieza en ceros");
  await toca(DUENO, quita(bien.id));
  igual((await pagosDe(4)).map((p) => [p.quitado, p.cerrado]), [[true, false], [false, true], [false, true]], "y lo de ayer ya no se mueve");
  await cuadra("también lo de ayer");

  await comio(2, [TORRE, 1]);
  await toca(BARRA, paga(2, 60));
  await sql`update pagos set created_at = created_at - interval '1 day' where cerrado_at is null and quitado_at is null`;
  await sql`update orders set created_at = created_at - interval '1 day' where paid_at is null`;
  await comio(2, [CERVEZA, 1]);
  igual((await cuenta(2)).falta, 48, "lo que ayer dejaron a medias no se le descuenta a la gente de hoy");
}

titulo("15. Los avisos en vivo");
{
  await limpia();
  const oido = [];
  const control = new AbortController();
  const cable = await fetch(`${LAB}/__vivo`, { signal: control.signal });
  const lector = cable.body.pipeThrough(new TextDecoderStream()).getReader();
  void (async () => { for (;;) { const { value, done } = await lector.read(); if (done) return; for (const [, texto] of value.matchAll(/data: (.+)/g)) oido.push(superjson.parse(texto)); } })().catch(() => {});
  const { id } = await pide(4, [TORRE, 1]);
  await toca(MESERO, { tipo: "confirmar", id, confirmada: true });
  await new Promise((r) => setTimeout(r, 100));
  const deCaja = () => oido.filter((m) => m.canal === "q:admin-caja").map((m) => m.datos.__floot);
  igual(deCaja(), [], "lo que hace la cocina no despierta la caja del dueño");
  const pago = paga(4, 100);
  await toca(MESERO, pago); await toca(MESERO, quita(pago.id));
  await api(DUENO, "POST", "admin/caja", { banco: null });
  await new Promise((r) => setTimeout(r, 100));
  igual(deCaja(), ["invalidate", "invalidate", "invalidate"], "cobrar, quitar un pago o cambiar el banco, sí");
  ver(!JSON.stringify(oido.filter((m) => m.canal !== "q:admin-caja")).includes("cobradoPor"), "a las demás pantallas no les llega quién cobró");
  control.abort();
}

titulo("16. La base de datos tampoco lo deja, aunque el programa se equivoque");
{
  await limpia();
  const [{ id: mesa }] = await sql`select id from mesas where numero = 1 and sucursal = 'cubitos'`;
  const bien = { id: randomUUID(), mesa_id: mesa, metodo: "efectivo", monto: 10, cobrado_por: "Prueba" };
  const noDeja = async (tabla, fila, codigo) => (await sql`insert into ${sql(tabla)} ${sql(fila)}`.then(() => "lo dejó", (e) => e.code)) === codigo;
  const NO_CUMPLE = "23514", REPETIDO = "23505", SIN_MESA = "23503";
  ver(await noDeja("pagos", { ...bien, monto: 0 }, NO_CUMPLE), "un pago de $0");
  ver(await noDeja("pagos", { ...bien, metodo: "bitcoin" }, NO_CUMPLE), "una forma de pago que no existe");
  ver(await noDeja("pagos", { ...bien, mesa_id: 9999 }, SIN_MESA), "un pago de una mesa que no existe");
  ver(await noDeja("pagos", { ...bien, quitado_at: new Date() }, NO_CUMPLE), "quitar un pago sin decir quién");
  ver(await noDeja("pagos", { ...bien, quitado_at: new Date(), quitado_por: "Prueba", cerrado_at: new Date() }, NO_CUMPLE), "que un pago quitado cierre una cuenta");
  await sql`insert into pagos ${sql(bien)}`;
  ver(await noDeja("pagos", bien, REPETIDO), "el mismo pago dos veces");
  ver(await noDeja("cuenta_banco", { banco: "Otro", clabe: "123", titular: "Quien sea" }, NO_CUMPLE), "una CLABE incompleta");
  ver(await noDeja("cuenta_banco", { id: 2, banco: "Otro", clabe: "032180000118359719", titular: "Quien sea" }, NO_CUMPLE), "dos cuentas de banco");
  ver(await noDeja("llamadas", { mesa_id: mesa, motivo: "cuenta", como: "enlinea" }, NO_CUMPLE), "que la mesa diga que ya pagó en línea");
}

await limpia();
await sql.end();
console.log(mal ? `\n${mal} por corregir` : "\nTodo bien");
process.exit(mal ? 1 : 0);
