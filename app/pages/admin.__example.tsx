import { defineScreens } from "@floot/examples";
import { restauranteDeMuestra, SABADO } from "../helpers/restauranteDeMuestra";

export default defineScreens({
  screens: [{ ...restauranteDeMuestra(SABADO), title: "Un día normal", description: "Pedidos, reservaciones y reseñas inventados" }],
});
