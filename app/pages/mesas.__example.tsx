import { defineScreens, httpError, pending } from "@floot/examples";
import { restauranteDeMuestra, SABADO } from "../helpers/restauranteDeMuestra";

// Un mismo sábado visto desde cada lugar: lo que confirmes en Mesas les sale a la cocina y a la barra.
// Se cambia de lugar con la lista de Floot. El menú de la app ya lleva al sistema de verdad, que pide entrar.
const sabado = restauranteDeMuestra(SABADO);
// Aquí no pide nadie: un aviso en vivo taparía justo lo que enseñan "Leyendo" y "No se pudo leer"
const callado = restauranteDeMuestra({ abierto: false });

export default defineScreens({
  screens: [
    { ...sabado, title: "Mesas", description: "Un sábado a las 3: cada 20 segundos alguien pide o llama. Todo es inventado: toca lo que quieras." },
    { ...sabado, route: "/cocina", title: "Cocina", description: "El mismo sábado: aquí sale lo que confirmes en Mesas" },
    { ...sabado, route: "/barra", title: "Barra", description: "El mismo sábado, para quien prepara en la barra y también atiende las mesas" },
    { ...sabado, route: "/admin", title: "Panel del dueño", description: "Pedidos de la página, reservaciones, reseñas y ventas" },
    { ...sabado, route: "/mesas/qr", title: "Códigos QR", description: "Son inventados: no imprimas estos" },
    { ...sabado, route: "/aparatos", title: "Aparatos", description: "Para que la cocina, la barra y los meseros entren sin la cuenta del dueño" },
    { ...restauranteDeMuestra({ abierto: false }), title: "Recién abierto", description: "Todavía no pide nadie" },
    { ...restauranteDeMuestra({ mesas: 0, abierto: false }), title: "Sin mesas", description: "Falta decir cuántas hay" },
    { ...sabado, storage: {}, title: "Tableta nueva", description: "Primero pregunta en qué sucursal está" },
    { ...callado, title: "Leyendo", backend: { ...callado.backend, "admin/tablero_GET": pending } },
    { ...callado, title: "No se pudo leer", backend: { ...callado.backend, "admin/tablero_GET": httpError(500) } },
    { ...restauranteDeMuestra({ rol: "user" }), title: "Cuenta sin permiso", description: "Alguien que no es el dueño" },
  ],
});
