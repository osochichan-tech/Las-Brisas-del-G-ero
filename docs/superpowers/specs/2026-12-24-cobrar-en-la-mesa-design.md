# Cobrar en la mesa: diseño

Qué se construye y por qué.

**Cómo va:** en uso desde el 24 de diciembre de 2026, en la página y en el sistema del restaurante. Falta la primera
cuenta cobrada con los aparatos de cada quien y que el dueño escriba su CLABE para ofrecer la transferencia.

## Qué problema resuelve

Hoy el mesero toca "Ya pagó $605" y la mesa se libera, pero nadie anota **cómo** pagó.
Al cerrar, el dueño no sabe cuánto debe haber en la caja, cuánto en la terminal y cuánto en el banco.

## Las cuatro formas de pagar

| Forma | Qué hace el cliente | Quién dice que ya pagó |
|---|---|---|
| Efectivo | Dice con cuánto paga y le llevan el cambio | Quien recibe el dinero |
| Tarjeta en la terminal | Espera a que le lleven la terminal | Quien ve "aprobada" en la terminal |
| Transferencia | Ve la CLABE y el monto exacto en su teléfono | Quien ve el depósito en la app del banco |
| Tarjeta desde su celular | Se va a la página de una empresa de cobros y ahí escribe su tarjeta | La empresa, de servidor a servidor |

La última no se ofrece todavía: necesita una cuenta de los dueños con esa empresa. La transferencia sale hasta que el
dueño escribe su cuenta de banco, y solo la ve una mesa que debe algo, porque ahí va el nombre de una persona.

Reglas que no se rompen:

- **Nuestra página nunca pide ni guarda números de tarjeta.** Eso lo hace la empresa de cobros en su propia página.
- **El teléfono del cliente nunca decide que ya pagó.** Una captura se edita y una dirección se inventa.
- **La CLABE la escribe el dueño en su panel.** No va en el código ni en el chat.
- **Lo que se cobra es lo que dice la cuenta**: sin comisión extra por tarjeta y sin propina puesta por el sistema.

## Cómo se guarda

Una cuenta es todo lo que la mesa ha pedido y no ha pagado. Cada pago es un renglón aparte de la tabla `pagos`: forma,
monto, a qué hora y quién lo recibió (el nombre del aparato: "Teléfono de Juan").

- Cuando los pagos completan el total, la cuenta se cierra y la mesa queda libre. Por eso "pagan entre varios" no necesita nada especial: son varios pagos.
- Nadie puede pagar más de lo que falta. Si el mesero y la barra cobran la misma mesa a la vez, el segundo ya no se anota.
- Cada pago trae su propio número inventado al momento de cobrar (como el folio de los pedidos). Si el internet falla y se manda dos veces, se guarda una.
- "Deshacer" quita el pago y la cuenta vuelve a abrirse como estaba. La barra puede hacerlo durante 15 minutos; después, solo el dueño.
- **Una cuenta cobrada no se vuelve a abrir si en esa mesa ya hay otra abierta**: a los que se sentaron después se les juntaría lo de los anteriores.
- Un pago quitado no se borra: queda marcado con quién lo quitó, y el dueño lo ve tachado en su caja. Si se borrara, alguien podría cobrar, quitarlo y quedarse con el dinero sin que se note.
- Si a una cuenta que va a medias le quitan un platillo, puede que ya alcance con lo que habían dado (y entonces se cierra sola) o que hayan dado de más. En ese caso no se cierra: dice cuánto hay que regresar.

### Para que el dinero siempre cuadre

- **Todo o nada.** Cobrar toca varias cosas: el pago, las comandas y la llamada de la mesa. Van en una *transacción*: si algo falla a la mitad, la base queda como estaba, no a medias.
- **Uno a la vez en cada mesa.** Antes de leer la cuenta, el servidor aparta esa mesa en la base (`SELECT … FOR UPDATE`). Si dos personas tocan "Ya pagó" en el mismo instante, la segunda espera su turno, vuelve a leer y ya no encuentra nada que cobrar.
- **Todos apartan en el mismo orden: primero la mesa.** En las pruebas salió que, si el mesero mandaba la cuenta a la barra justo cuando el cliente la pedía desde su teléfono, cada uno apartaba una cosa y esperaba la del otro. La base lo descubre y cancela a uno, y al cliente le salía un error. Se llama *deadlock*, y se quita pidiendo las cosas en el mismo orden.
- **Una sola hora.** El pago, las comandas y la llamada que se cierran juntas llevan exactamente la misma hora. Así, para deshacer, se sabe qué regresar.
- **Sin internet no se da nada por cobrado.** El toque se ve de inmediato, pero cuenta hasta que el servidor lo guarda. Si el aparato se quedó sin red, el cobro espera y se manda solo al volver. Si hay wifi pero nadie contesta, lo intenta tres veces y avisa «No se guardó», con un botón para reintentar, y la mesa vuelve a deber.
- **Ninguna petición espera para siempre.** Con mala señal se puede quedar colgada: ni llega ni falla. En las pruebas la pantalla decía «Libre» y el pago no llegaba nunca. Ahora se corta a los 8 segundos y se manda otra vez. Puede llegar dos veces, y no pasa nada: el servidor no repite lo que ya está hecho.
- **La base también dice que no.** Un monto en cero, una forma de pago que no existe o un pago cerrado y quitado a la vez no se pueden guardar, aunque un día el código se equivoque.

### Cómo se probó

- Las reglas (cuánto falta, el cambio, partes iguales, la CLABE) tienen pruebas chicas que corren en segundos.
- El servidor se probó por su API con todo lo que puede salir mal: dos cobros a la vez, el internet que se va, un pedido que llega justo al cobrar, un aparato que pide lo que no le toca.
- De punta a punta, con navegadores: un teléfono, el mesero, la barra y el dueño, cada uno con su aparato vinculado.
- Miles de acciones al azar: después de cada una tienen que coincidir lo que enseñó la pantalla y lo que guardó el servidor, y cada cuenta cerrada tiene que cuadrar. Algunas llegan dos veces, y la segunda no debe mover nada.
- Y las pruebas también se probaron: se rompe una regla a propósito y alguna tiene que fallar. Una prueba que nunca falla no cuida nada.
- El cambio a la base se corrió sobre una copia con la forma de la real y datos adentro: no movió nada de lo que ya había, y la app publicada en ese momento siguió funcionando con él.
- Antes de publicarlo se cobró de mentira en una copia del proyecto dentro de Floot, con su propia base de datos: es la misma que usa el sistema real, no una parecida.

## Qué ve cada quien

- **Cliente:** "La cuenta, por favor" abre su cuenta y pregunta cómo va a pagar. Solo salen las formas que estén disponibles.
- **Mesero:** el aviso ya dice qué llevar ("Paga con $700, son $95 de cambio", "Paga con tarjeta: hace falta la terminal"). Al cobrar escoge la forma y ve el cambio.
- **Barra:** las cuentas pedidas llegan solas a su pantalla, sin papel, y desde ahí se pueden cobrar. También ve las últimas cobradas, por si hay que regresar una. Como la misma persona atiende las mesas, ahí le sale además todo lo del mesero (ver `2026-12-24-una-persona-mesas-y-barra-design.md`).
- **Dueño:** en "Caja" ve lo que entró hoy por forma de pago y por sucursal, quién cobró y quién quitó cada pago, y escribe sus datos para transferencias. Nadie más puede ver la caja ni cambiar esos datos: con otro aparato, alguien podría poner su propia cuenta.
- **Cocina:** igual que antes. No cobra.

## Lo que contestaron los dueños

- **"Las facturas en la barra" son la cuenta de cada mesa.** Hoy la escriben en hojas de papel que ya vienen numeradas en rojo.
- **Cobra quien atiende.** La barra y las mesas las lleva la misma persona, así que puede cobrar desde las dos pantallas.
- **Las dos sucursales usan la misma cuenta de banco.** Así estaba hecho: es una sola.

Queda una duda: el número rojo de sus hojas. La cuenta en pantalla **no sustituye** esas hojas mientras su contador no lo
diga, y el "N.º 0133" de nuestras comandas no es ese número: solo distingue un pedido de otro. Antes de juntar las dos
cosas hay que ver una hoja en blanco.

## Cuando se conecte la tarjeta desde el celular

- **El monto lo confirma el servidor.** El teléfono manda la cantidad que la persona vio; si la cuenta cambió mientras tanto, contesta que no (409 `cuenta`) y se la vuelve a enseñar. Nadie paga una cantidad que no vio.
- **El aviso de la empresa puede tardar unos segundos.** Al regresar de su página, la carta debe decir "Estamos confirmando tu pago" y no ofrecer pagar otra vez.
- **Puede llegar un pago de una cuenta que ya se cobró** (el mesero la cobró en efectivo mientras alguien pagaba con el celular). Ese dinero se regresa solo, por medio de la empresa.
- **Quien tiene el código de la mesa puede ver su cuenta** (platillos y total). Es lo mismo que ver el papel sobre la mesa; si un código se filtra, el dueño lo cambia desde los códigos QR.

## Queda para después

Propina anotada aparte, dividir por platillo, factura electrónica para quien la pida, y la conexión de verdad con la empresa de cobros
(necesita una cuenta a nombre de los dueños). En la muestra ese paso es una simulación que lo dice en pantalla.
