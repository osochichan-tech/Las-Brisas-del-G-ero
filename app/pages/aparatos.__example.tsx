import { defineScreens } from "@floot/examples";
import { restauranteDeMuestra, SABADO } from "../helpers/restauranteDeMuestra";

export default defineScreens({
  screens: [
    { ...restauranteDeMuestra(), title: "Tres vinculados", description: "Saca un código: a los 9 segundos hace como si alguien lo hubiera escaneado" },
    { ...restauranteDeMuestra({ aparatos: [] }), title: "Ninguno todavía" },
    { ...restauranteDeMuestra({ ...SABADO, vinculado: { puesto: "cocina", sucursal: "cubitos" } }), route: "/cocina", title: "La tableta de la cocina", description: "Ya vinculada: sin menú, nada más lo suyo" },
    { ...restauranteDeMuestra({ ...SABADO, vinculado: { puesto: "mesero", sucursal: "cubitos" } }), route: "/mesas", title: "El teléfono de un mesero", description: "Sin las ventas ni los códigos" },
  ],
});
