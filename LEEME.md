# Copia de las pantallas del restaurante

Mesas, Cocina, Barra, códigos QR, aparatos y el panel del dueño. Viven y se publican en Floot;
esta rama guarda una copia por si algún día hace falta.

- `app/`: el cambio que sigue, ya probado pero **sin publicar**. Lo que corre hoy en Floot es `app/` en el commit 1177cc1 de esta misma rama.
- Lo demás es el laboratorio: levanta la app en una compu con su propia base de datos, para
  probar los cambios sin tocar la publicada. Se empieza con `./prender.sh`.

Las pruebas, después de prenderlo y de servir la página en el puerto 8765 (y la del commit a0adbcf de `main` en el 8766,
que es la de antes del cobro):

- `node probar.mjs`: las reglas, una por una. `./larga.sh`: todo junto, con navegadores. `./larga.sh vistas`: que se vea bien.
- `node azar.mjs 900`: cientos de acciones al azar. La pantalla, el servidor y la muestra tienen que quedar iguales.
- `node probar-migracion.mjs`: el cambio a la base de datos sobre una como la que está en vivo. Necesita en `floot/` la
  app de antes de ese cambio.
- `python3 mutar.py mutantes/casos.json`: rompe una regla a la vez y revisa que alguna prueba lo note.

`subida/` es lo que se usó para pasar el cobro a Floot el 24 de diciembre de 2026: los pasos, el cambio a la base de
datos, los parches y el ensayo que se corrió en una copia antes de publicar. `PASOS-una-persona.md` y
`parches-una-persona/` son del cambio que le sigue, publicado el 25: que quien atiende la barra vea ahí también lo de las mesas.
`PASOS-cuenta-y-aparato.md` es un arreglo chico que va después; ahí dice si ya se publicó.

Aquí no hay contraseñas ni los códigos reales de las mesas.
