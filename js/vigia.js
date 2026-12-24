/* =============================================================
   vigia.js — Volver a preguntar, cada vez con más calma

   Pregunta a los 5 segundos, luego a los 10, a los 20… Así ves cambiar las
   cosas sin tocar nada, y quien deja la ventana abierta toda la comida no
   está preguntando todo el tiempo: cada pregunta despierta al servidor, y
   eso cuesta.

     const vigia = crearVigia({ preguntar, hayQue });
     vigia.ya();       pregunta ahora y luego sigue
     vigia.esperar();  la primera pregunta es en 5 segundos
     vigia.parar();
   ============================================================= */

const ESPERAS = [5, 10, 20, 40, 80, 160];   // segundos

/** preguntar: la función (async) que pregunta. hayQue: dice si todavía hace falta seguir. */
export function crearVigia({ preguntar, hayQue }) {
  let reloj;   // el de la siguiente pregunta

  function parar() {
    clearTimeout(reloj);
    reloj = undefined;
  }

  function esperar(vuelta = 0) {
    parar();
    if (vuelta === ESPERAS.length || !hayQue()) return;
    const este = setTimeout(async () => {
      await preguntar();
      if (reloj === este) esperar(vuelta + 1);   // si no, mientras contestaban empezó otra cuenta
    }, ESPERAS[vuelta] * 1000);
    reloj = este;
  }

  async function ya() {
    parar();
    await preguntar();
    esperar();
  }

  return { ya, esperar: () => esperar(), parar };
}
