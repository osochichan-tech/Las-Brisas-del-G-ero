import { defineScreens, httpError, pending } from "@floot/examples";
import { restauranteDeMuestra, SABADO } from "../helpers/restauranteDeMuestra";

const sabado = restauranteDeMuestra(SABADO);
// Aquí no pide nadie: un aviso en vivo taparía justo lo que enseñan "Leyendo" y "No se pudo leer"
const callado = restauranteDeMuestra({ abierto: false });

export default defineScreens({
  screens: [
    { ...sabado, title: "Sábado a las 3", description: "Cada 20 segundos alguien pide o llama. Todo es inventado: toca lo que quieras." },
    { ...restauranteDeMuestra({ abierto: false }), title: "Recién abierto", description: "Todavía no pide nadie" },
    { ...restauranteDeMuestra({ mesas: 0, abierto: false }), title: "Sin mesas", description: "Falta decir cuántas hay" },
    { ...sabado, storage: {}, title: "Tableta nueva", description: "Primero pregunta en qué sucursal está" },
    { ...callado, title: "Leyendo", backend: { ...callado.backend, "admin/tablero_GET": pending } },
    { ...callado, title: "No se pudo leer", backend: { ...callado.backend, "admin/tablero_GET": httpError(500) } },
    { ...restauranteDeMuestra({ rol: "user" }), title: "Cuenta sin permiso", description: "Alguien que no es el dueño" },
  ],
});
