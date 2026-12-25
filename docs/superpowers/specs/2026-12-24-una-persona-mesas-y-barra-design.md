# Una persona en mesas y barra: diseño

Qué cambia y por qué.

**Cómo va:** publicado en el sistema del restaurante el 25 de diciembre de 2026. Falta probarlo en sus tabletas, con un
pedido de verdad.

## Qué problema resuelve

El sistema suponía dos personas: el mesero, con su teléfono, y alguien más en la barra, con una tableta. La barra sonaba
solo por sus comandas y por las cuentas. Los dueños aclararon que **la misma persona atiende la barra y las mesas**, y
entonces había un hueco: con la pantalla de la barra enfrente, no se enteraba de que una mesa la llamaba, de que había
un pedido por confirmar ni de que en la cocina ya había un plato por recoger.

## Qué cambia

Las dos pantallas tienen la misma lista, **"Por atender"**, y suenan por lo mismo. Solo cambia lo que va al lado:

| Pantalla | Dónde se usa | Al lado de "Por atender" |
|---|---|---|
| Mesas | En la mano | El plano, con lo que tiene cada mesa |
| Barra | En la tableta de la barra | En grande, lo que hay que preparar ahí. En el teléfono son dos pestañas |

- **De lo más urgente a lo que puede esperar:** quien llama, quien pide la cuenta, lo que ya está en la cocina y se
  enfría, lo que hay que confirmar y, al final, lo que hay que preparar en la barra. En cada grupo, lo más viejo primero.
- **Lo de la barra se entrega en un toque.** Antes eran dos: "Ya está" y, al llevarla, "Ya la entregué". Con una sola
  persona el primero sobra, porque nadie tiene que avisarle.
- **Suena todo menos lo que ya se está preparando.** Eso ya sonó cuando lo pidieron; repetirlo cada minuto solo estorba.
- **Todo se puede deshacer**, desde las dos pantallas.
- **La cocina sigue igual.** Solo puede decir "Ya está" de lo suyo; no confirma, no entrega y no cobra. El servidor revisa
  la misma regla, no solo la pantalla.

No cambia la base de datos: son las mismas tablas y los mismos pasos de cada comanda.

## Lo que se pensó y no se hizo

- **Una sola pantalla con todo.** En el teléfono no cabe, y en la barra las comandas tienen que leerse de lejos.
- **Quitar el puesto "Barra".** Se queda porque dice con qué pantalla abre cada aparato: el teléfono en Mesas y la tableta
  en Barra. Los dos pueden hacer lo mismo.

## Si algún día son dos personas

Funciona igual: las dos ven la misma lista y, si tocan lo mismo a la vez, cuenta una sola vez y la otra pantalla se
pone al día sola. Lo que ya no habría es un aviso de "la bebida está lista": si una persona prepara y otra lleva, habría
que regresar ese botón a la barra. La lista ya sabe enseñarlo.

## Cómo se probó

- Un servicio completo con **un solo aparato**: primero con la tableta de la barra y luego con el teléfono, desde que la
  mesa pide hasta que paga. Después con los dos a la vez.
- Lo que no debe poder hacer la cocina, pidiéndoselo directo al servidor.
- 64 reglas rotas a propósito, una por una: en las 64 alguna prueba lo nota.
- En compu, tableta y teléfono, con un revisor automático de accesibilidad (axe) y usando solo el teclado. De ahí
  salieron dos arreglos: las barras fijas tapaban el botón enfocado, y el letrero de "Cargando" no se leía bien sobre la
  madera. Falta probarlo con tabletas de verdad y con un lector de pantalla.
