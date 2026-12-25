# Subir "una persona en mesas y barra"

**Hecha el 25 de diciembre de 2026**, con el restaurante cerrado. Quedó publicada la versión
`1798179124123bee304a9-ff5c-45f6-9910-679d2add2fa4`. Las mesas, los pedidos y las llamadas quedaron idénticos.

Son 25 archivos de la app de Floot. No cambia la base de datos, ni la página, ni los códigos de las mesas, y los aparatos
ya vinculados siguen vinculados. El servidor solo cambia una regla: el aparato de la barra puede lo mismo que el del
mesero (`helpers/puestos`).

Hacerlo con el restaurante cerrado (abre de 9 am a 7 pm), para no cambiarle la pantalla a nadie a medio servicio. Una
pantalla que se haya quedado abierta sigue con la versión de antes hasta que se recarga; no debería fallar, porque las
peticiones al servidor son las mismas.

## 1. Ver que nada cambió

- El principal `05390285-576f-4d7b-94e6-472d76d786f2` debe seguir publicado con la versión
  `179816224792278f942bf-e5b6-4b21-9b93-8920cca5cfa8` (24 de diciembre). Si no, leer qué cambió antes de seguir.
- `get_hosting_usage`: si hoy ya van más de $0.20 de los $0.30, avisar en vez de probar.
- Floot da 100 cambios al día y los renueva a las 19:00 UTC (1 pm en Pachuca). Aquí bastan unos 20.

## 2. La copia

- Se reusa "Mesas y cocina" `4a669dd0-11c0-457f-bfd0-c28867e84882`: el plan gratis solo deja una abierta, y tiene el mismo
  código que el principal (`compare_branches` lo confirma).
- `apply_patch` con `parches-una-persona/01` a `05`, en orden.
- `read_files` de los 25 (`limit: 1`) y `python3 herramientas/huellas.py <salida>`: todos deben decir NUEVO.
- `typecheck` y `run_tests`.
- Ver los ejemplos de Barra y de Mesas en la vista previa.

## 3. Unir y publicar

- `compare_branches`: esos 25 archivos y ningún `__dev/*_POST`.
- `start_merge` y `get_merge_status` hasta `done`.
- `query_database` en el principal, contando antes y después: mesas, pedidos, llamadas, pagos y aparatos deben quedar igual.
- `publish_app` y `get_job_status`.

## 4. Revisar en vivo, sin mandar nada

- `vivo-mesas.mjs` (sin permiso no se entra) y `codigo-publicado.mjs` (lo que baja la app ya es el código nuevo).
- No se mandan pedidos, llamadas ni cobros de prueba al restaurante.

## 5. Después

- En la rama `una-persona-mesas-y-barra`: poner la fecha en "Cómo va" del diseño y unirla a `main`. Son puros documentos.
- `app/` pasa a ser lo publicado: copiarla a `floot/` (sin `__dev`), poner al día `EN_VIVO` en `respaldar.sh` y correrlo.

## Si algo sale mal

- Antes de unir no pasó nada: la copia está aparte.
- Después: en Floot, regresar al punto "Before merge" (`d4e43472-e629-489b-833d-57f61e2408fb`) y volver a publicar. No hay
  base de datos que regresar.
