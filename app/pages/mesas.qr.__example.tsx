import { defineScreens } from "@floot/examples";
import { restauranteDeMuestra } from "../helpers/restauranteDeMuestra";

export default defineScreens({
  screens: [
    { ...restauranteDeMuestra(), title: "Siete mesas", description: "Los códigos son inventados: no imprimas estos" },
    { ...restauranteDeMuestra({ mesas: 0 }), title: "Sin mesas" },
  ],
});
