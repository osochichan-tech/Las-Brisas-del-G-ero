# El teléfono vinculado que también tiene la cuenta del dueño

**Estado: publicado el 25 de diciembre de 2026** (publicación `17982326810508ee440d3-c1d1-4b76-90ec-3be3fdbce2bf`).
La base quedó igual y los cinco puntos de la revisión en vivo pasan. Para regresar: restaurar en Floot el punto
`f97e0d21-2a8a-454c-90b2-80e4b5e68a3d` («Before merge») y publicar otra vez.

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
al restaurante. Antes de publicar fallaban `/admin`, `/aparatos` y `/mesas/qr`; ahora pasan los cinco puntos.

La prueba es `node cuenta-y-aparato.mjs`, en el laboratorio: atrasa a propósito cada una de las dos respuestas.
