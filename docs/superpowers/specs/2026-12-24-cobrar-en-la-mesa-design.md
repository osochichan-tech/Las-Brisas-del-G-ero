# Cobrar en la mesa: diseño

El dibujo ya está aprobado, y se pidió verlo funcionando en la muestra **antes** de tocar el sistema real.
Aquí queda qué se construye y por qué. La muestra usa la misma lógica que usaría el sistema.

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

Reglas que no se rompen:

- **Nuestra página nunca pide ni guarda números de tarjeta.** Eso lo hace la empresa de cobros en su propia página.
- **El teléfono del cliente nunca decide que ya pagó.** Una captura se edita y una dirección se inventa.
- **La CLABE la escribe el dueño en su panel.** No va en el código ni en el chat.
- **Lo que se cobra es lo que dice la cuenta**: sin comisión extra por tarjeta y sin propina puesta por el sistema.

## Cómo se guarda

Una cuenta es todo lo que la mesa ha pedido y no ha pagado. Cada pago es un renglón aparte: forma, monto y quién lo recibió.

- Cuando los pagos completan el total, la cuenta se cierra y la mesa queda libre. Por eso "pagan entre varios" no necesita nada especial: son varios pagos.
- Nadie puede pagar más de lo que falta. Si el mesero y la barra cobran la misma mesa a la vez, el segundo ya no se anota.
- Cada pago trae su propio número inventado al momento de cobrar (como el folio de los pedidos). Si el internet falla y se manda dos veces, se guarda una.
- "Deshacer" quita el pago y la cuenta vuelve a abrirse como estaba. La barra puede hacerlo durante 15 minutos; después, solo el dueño.
- **Una cuenta cobrada no se vuelve a abrir si en esa mesa ya hay otra abierta**: a los que se sentaron después se les juntaría lo de los anteriores.
- Un pago quitado no se borra: queda marcado y el dueño lo ve tachado en su caja. Si se borrara, alguien podría cobrar, quitarlo y quedarse con el dinero sin que se note.

## Qué ve cada quien

- **Cliente:** "La cuenta, por favor" abre su cuenta y pregunta cómo va a pagar. Solo salen las formas que estén disponibles.
- **Mesero:** el aviso ya dice qué llevar ("Paga con $700, son $95 de cambio", "Paga con tarjeta: hace falta la terminal"). Al cobrar escoge la forma y ve el cambio.
- **Barra:** las cuentas pedidas llegan solas a su pantalla, sin papel, y desde ahí se pueden cobrar. También ve las últimas cobradas, por si hay que regresar una.
- **Dueño:** en "Caja" ve lo que entró hoy por forma de pago y por sucursal, y escribe sus datos para transferencias.
- **Cocina:** igual que antes. No cobra.

## Falta confirmar con los dueños

- **"Las facturas en la barra"** se entendió como la cuenta de cada mesa. Si querían la factura con RFC, o las de sus proveedores, es otra cosa y se diseña aparte.
- Si la barra cobra, solo el mesero, o los dos. Aquí pueden los dos.
- Si las dos sucursales reciben las transferencias en la misma cuenta de banco. Aquí es una sola.

## Cuando se conecte de verdad

- **El monto lo confirma el servidor.** El teléfono manda la cantidad que la persona vio; si la cuenta cambió mientras tanto, contesta que no (409 `cuenta`) y se la vuelve a enseñar. Nadie paga una cantidad que no vio.
- **El aviso de la empresa puede tardar unos segundos.** Al regresar de su página, la carta debe decir "Estamos confirmando tu pago" y no ofrecer pagar otra vez.
- **Puede llegar un pago de una cuenta que ya se cobró** (el mesero la cobró en efectivo mientras alguien pagaba con el celular). Ese dinero se regresa solo, por medio de la empresa.
- **Quien tiene el código de la mesa puede ver su cuenta** (platillos y total). Es lo mismo que ver el papel sobre la mesa; si un código se filtra, el dueño lo cambia desde los códigos QR.

## Queda para después

Propina anotada aparte, dividir por platillo, factura con RFC, y la conexión de verdad con la empresa de cobros
(necesita una cuenta a nombre de los dueños). En la muestra ese paso es una simulación que lo dice en pantalla.
