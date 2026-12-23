/* =============================================================
   fotos.js — Qué platillos tienen foto

   La clave es "categoría/Nombre", tal como están en la carta. Para sumar otra:
     1. recorta el plato (fondo transparente) y guárdalo en assets/img,
     2. agrégalo aquí.
   En la carta sale en grande, sobre el sol del logo. Los platillos sin foto se
   ven bien igual: su hoja lleva una pintura de lo que son (pinturas.js).
   ============================================================= */

const MANOS = "Comida real de nuestra cocina, manos hechas con IA";

const FOTOS = {
  "entradas/Torre de mariscos": {
    src: "assets/img/servir-torre-726.webp",
    srcset: "assets/img/servir-torre-480.webp 480w, assets/img/servir-torre-726.webp 726w",
    alt: "Unas manos sirven la torre de mariscos: pulpo, camarón y aguacate en un plato negro",
    lado: "right",        // los brazos entran por la derecha: la foto se pega a esa orilla
    enLaCarta: "asomada", // arriba no hay nada cortado: la torre puede salirse de su cuadro
    nota: MANOS,
  },
  "atun/Tostadas de atún rasurado": {
    src: "assets/img/servir-tostadas-1097.webp",
    srcset: "assets/img/servir-tostadas-560.webp 560w, assets/img/servir-tostadas-1097.webp 1097w",
    alt: "Unas manos sirven una orden de tres tostadas de atún rasurado con cebolla morada, pepino, ajonjolí negro y limón",
    lado: "center",
    enLaCarta: "llena",   // los brazos entran por arriba y por abajo: la foto llena su cuadro, o la mano quedaría volando
    nota: MANOS,
  },
};

/** La foto de un platillo, o null si todavía no tiene. */
export function fotoDe(platillo, categoria) {
  return FOTOS[`${categoria.id}/${platillo.nombre}`] ?? null;
}
