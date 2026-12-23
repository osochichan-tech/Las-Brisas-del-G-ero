import { defineScreens, httpError, pending } from "@floot/examples";
import { restauranteDeMuestra, SABADO } from "../helpers/restauranteDeMuestra";

const sabado = restauranteDeMuestra(SABADO);

export default defineScreens({
  screens: [
    { ...sabado, title: "Sábado a las 3", description: "Cada 20 segundos alguien pide o llama. Todo es inventado: toca lo que quieras." },
    { ...restauranteDeMuestra({ abierto: false }), title: "Recién abierto", description: "Todavía no pide nadie" },
    { ...restauranteDeMuestra({ mesas: 0, abierto: false }), title: "Sin mesas", description: "Falta decir cuántas hay" },
    { ...sabado, storage: {}, title: "Tableta nueva", description: "Primero pregunta en qué sucursal está" },
    { ...sabado, title: "Leyendo", backend: { ...sabado.backend, "admin/tablero_GET": pending } },
    { ...sabado, title: "No se pudo leer", backend: { ...sabado.backend, "admin/tablero_GET": httpError(500) } },
    { ...restauranteDeMuestra({ rol: "user" }), title: "Cuenta sin permiso", description: "Alguien que no es el dueño" },
  ],
});
