import json
M, J, T = "app/helpers/mesas.tsx", "app/helpers/caja.tsx", "app/helpers/tablero.tsx"
E = "app/endpoints/"
casos = [
 [M, ".where(esLaMesaDe(accion)).forUpdate()", ".where(esLaMesaDe(accion))", "apartar la mesa mientras se cobra"],
 [M, 'if (accion.tipo === "pagar" && (await', 'if (accion.tipo === "pagar" && !accion.id && (await', "un reintento atrasado no revive un pago quitado"],
 [M, "if (debeAlgo(ahora, mesa.numero)) return YA_HAY_OTRA_CUENTA;", "", "no se junta la cuenta de antes con la de otros"],
 [M, 'if (quien !== "dueño" && yaPasoRato(', "if (yaPasoRato(", "el dueño puede después de 15 minutos"],
 [M, 'if (quien !== "dueño" && yaPasoRato(', 'if (quien === "dueño" && yaPasoRato(', "los aparatos no, después de 15 minutos"],
 [M, '.where("metodo", "!=", "enlinea")', "", "lo pagado en línea no se quita aquí"],
 [M, """    .where("createdAt", ">=", HOY)
    .executeTakeFirst();
  if (!pago""", """    .executeTakeFirst();
  if (!pago""", "lo de ayer ya no se mueve"],
 [M, 'select(["id", "numero"]).where("sucursal", "=", sucursal)', 'select(["id", "numero"])', "no se toca lo de otra sucursal"],
 [M, "AND atendida_at = ${pago.cerradoAt}\n", "AND atendida_at IS NULL\n", "al deshacer regresa la cuenta que habían pedido"],
 [M, "AND otra.atendida_at IS NULL)", "AND false)", "si ya pidieron otra vez la cuenta, no truena"],
 [M, "...(pagada && !era?.pagada && { paidAt: hora })", "", "la comanda queda pagada"],
 [M, "...(pagada && !era?.pagada && { paidAt: hora })", "...(pagada && { paidAt: hora })", "la hora de pago no cambia al entregarla después"],
 [M, 'else if (llamada.vista && !era.vista) await', "else if (false) await", "se guarda que ya la vieron"],
 [M, "if (atendidas.length) await", "if (false) await", "se guarda que ya atendieron la llamada"],
 [M, "if (quitados.length) await", "if (false) await", "se guarda que quitaron el pago"],
 [M, "if (completos.length) await", "if (false) await", "se guarda que se cerró la cuenta"],
 [M, """      .where("pagos.createdAt", ">=", HOY)
      .where("pagos.quitadoAt", "is", null)""", """      .where("pagos.createdAt", ">=", HOY)""", "un pago quitado no cuenta"],
 [M, """      .where("pagos.createdAt", ">=", HOY)
      .where("pagos.quitadoAt", "is", null)""", """      .where("pagos.quitadoAt", "is", null)""", "lo que ayer quedó a medias no cuenta hoy"],
 [M, '.where("llamadas.createdAt", ">=", HOY)', "", "las llamadas de ayer no salen"],
 [M, """      .where("orders.createdAt", ">=", HOY)
""", "", "las comandas de ayer no se cobran hoy"],
 [M, "mesa: mesa.numero, cerradas: true }", "mesa: mesa.numero }", "se puede deshacer una cancelación"],
 [M, '"mesas.numero": mesa }', '"mesas.numero": undefined }', "la cuenta es de una sola mesa"],
 [M, "pagos.filter((p) => !p.cerradoAt).map(aPago)", "pagos.map(aPago)", "los de una cuenta cerrada no bajan la siguiente"],
 [M, "`${pago.numero} ${hora}`", "hora", "dos mesas cobradas en el mismo instante"],
 [M, "b.hora.localeCompare(a.hora)", "a.hora.localeCompare(b.hora)", "la última cobrada, primero"],
 [M, '.set({ paidAt: null }).where("mesaId", "=", mesa.id)', ".set({ paidAt: null })", "deshacer una mesa no abre otra"],
 [M, '.set({ cerradoAt: null }).where("mesaId", "=", mesa.id)', ".set({ cerradoAt: null })", "ni sus pagos"],
 [M, "vista_at = EXCLUDED.vista_at,", "vista_at = llamadas.vista_at,", "si cambian de idea vuelve a avisar"],
 [M, "ELSE llamadas.created_at END", "ELSE now() END", "sin perder su lugar en la fila"],
 [M, "THEN now() ELSE", "THEN llamadas.created_at ELSE", "la de ayer empieza de nuevo"],
 [M, "cobradoPor: nombre", 'cobradoPor: "Alguien"', "quién cobró"],
 [J, """    .where("pagos.createdAt", ">=", HOY)
""", "", "la caja es la de hoy"],
 [J, '.orderBy("pagos.createdAt", "desc")', '.orderBy("pagos.createdAt")', "lo más nuevo, primero"],
 [J, ".doUpdateSet({ ...banco, updatedAt: new Date() })", ".doNothing()", "cambiar la cuenta de banco"],
 [J, 'await db.deleteFrom("cuentaBanco").execute()', "0", "dejar de ofrecer transferencia"],
 [E + "admin/tablero_POST.ts", "if (porQueNo) return", "if (false) return", "se dice por qué no"],
 [E + "admin/tablero_POST.ts", 'if (accion.tipo === "pagar" || accion.tipo === "quitarPago") await avisarCaja();', "", "la caja se entera"],
 [E + "admin/tablero_POST.ts", 'if (accion.tipo === "pagar" || accion.tipo === "quitarPago") await avisarCaja();', "await avisarCaja();", "sin despertarla por la cocina"],
 [E + "admin/tablero_POST.ts", "if (!puede(quien, sucursal, accion)) return", "if (false) return", "la cocina no cobra"],
 [E + "admin/caja_GET.ts", "if (auth.response) return auth.response;", "", "la caja solo la ve el dueño"],
 [E + "admin/caja_POST.ts", "if (auth.response) return auth.response;", "", "el banco solo lo cambia el dueño"],
 [E + "admin/caja_POST.ts", "    await avisarCaja();\n", "", "la caja se entera del banco"],
 [E + "admin/update_POST.ts", '.where("id", "=", b.id).where("mesaId", "is", null)', '.where("id", "=", b.id)', "el panel no mueve comandas de mesa"],
 [E + "mesa/cuenta_GET.ts", "if (!(await buscarMesa(consulta.data)))", "if (false)", "la cuenta pide el código de la mesa"],
 [E + "mesa/estado_GET.ts", "pagada: f.paidAt !== null", "pagada: false", "el teléfono sabe que ya pagó"],
 [E + "_realtime/token_POST.ts", '      channels.query(["admin-caja"]),\n', "", "el dueño oye los avisos de la caja"],
 [T, "if (suelto) return cerrarSiYa(", "if (suelto) return ((x: Tablero, ..._: unknown[]) => x)(", "si sobra y se quita, la cuenta se cierra"],
 [T, "c.mesa === mesa && porPagar(c) ? { ...c, pagada: true }", "c.mesa === mesa ? { ...c, pagada: true }", "una cancelada no se cobra"],
]
json.dump(casos, open("/tmp/claude-0/s/326391597421/scratchpad/mutantes/serv.json", "w"), ensure_ascii=False)
print(len(casos))
