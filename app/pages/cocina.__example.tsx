import { defineScreens } from "@floot/examples";
import { restauranteDeMuestra, SABADO } from "../helpers/restauranteDeMuestra";

export default defineScreens({
  screens: [
    { ...restauranteDeMuestra({ ...SABADO, confirmaSola: true }), title: "Sábado a las 3", description: "Cada 20 segundos llega otra comanda. Todo es inventado: toca lo que quieras." },
    { ...restauranteDeMuestra({ abierto: false }), title: "Nada pendiente" },
  ],
});
