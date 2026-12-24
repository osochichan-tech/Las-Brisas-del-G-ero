# Copia de las pantallas del restaurante

Mesas, Cocina, Barra, códigos QR, aparatos y el panel del dueño. Viven y se publican en Floot;
esta rama guarda una copia por si algún día hace falta.

- `app/`: las pantallas con el cobro en la mesa, y la parte del servidor que guarda los pagos. **Todavía no está publicado.**
- Lo demás es el laboratorio: levanta la app en una compu con su propia base de datos, para
  probar los cambios sin tocar la publicada. Se empieza con `./prender.sh`.

Las pruebas, después de prenderlo:

- `node probar.mjs`: las reglas, una por una. `./larga.sh`: todo junto, con navegadores. `./larga.sh vistas`: que se vea bien.
- `node azar.mjs 900`: cientos de acciones al azar. La pantalla, el servidor y la muestra tienen que quedar iguales.
- `node probar-migracion.mjs`: el cambio a la base de datos sobre una como la que está en vivo. Necesita en `floot/` la
  app publicada: es la carpeta `app/` de la rama `respaldo-pantallas-floot`.
- `python3 mutar.py mutantes/casos.json`: rompe una regla a la vez y revisa que alguna prueba lo note.

Aquí no hay contraseñas ni los códigos reales de las mesas.
