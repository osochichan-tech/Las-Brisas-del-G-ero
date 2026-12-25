# El teléfono vinculado que también tiene la cuenta del dueño

**Estado: aprobado el 25 de diciembre de 2026, falta publicarlo.** Floot deja hacer cambios otra vez a las 19:00 UTC
(1 pm en Pachuca).

## Qué pasaba

Al abrir una pantalla, la app pregunta dos cosas a la vez: si hay una cuenta abierta y si el aparato está vinculado.
Si contestaba primero la del aparato, `/admin`, `/aparatos` y `/mesas/qr` mandaban a Mesas, aunque fuera el dueño.
No se perdía nada ni se veía de más: desde Mesas, su menú trae todo. Entrando por `/login` no pasa.

## Qué cambia

Un archivo, `components/ProtectedRoute.tsx`: antes de regresar a alguien a su pantalla, se espera a saber si hay cuenta.
Las pantallas que sí le tocan al aparato (Mesas, Barra, Cocina) no esperan nada: abren igual de rápido que antes,
aunque la pregunta de la cuenta nunca conteste. No toca la base de datos ni los permisos del servidor.

## Cómo se sube

1. En la copia de prueba «Mesas y cocina», aplicar `parches-cuenta-y-aparato/01-ProtectedRoute.patch` y revisar los tipos.
2. Comparar con la principal: solo debe salir ese archivo.
3. Unir, contar que la base siga igual (mesas, orders, llamadas, pagos, aparatos) y publicar.
4. Comprobar en vivo, sin mandar pedidos: `node vivo-cuenta-y-aparato.mjs` y `node vivo-mesas.mjs` (sin `pedir`).

`vivo-cuenta-y-aparato.mjs` abre la app publicada con respuestas inventadas dentro del navegador: ninguna petición le llega
al restaurante. Antes de publicar fallan `/admin`, `/aparatos` y `/mesas/qr`; después deben pasar los cinco puntos.

La prueba es `node cuenta-y-aparato.mjs`, en el laboratorio: atrasa a propósito cada una de las dos respuestas.
