# Subir el cobro al sistema real

**Hecho el 24 de diciembre de 2026, entre las 7:20 y las 7:37 pm (hora de Pachuca), con el restaurante cerrado.**

## Lo que cambió al hacerlo

- Se ensayó en la copia "Mesas y cocina" dentro de Floot: ahí se aplicaron los parches y se corrió `ensayo.mjs` (23 revisiones).
- Antes de unir se borraron de la copia las dos puertas de prueba (`endpoints/__dev/*_POST`): en el proyecto principal
  usarían la base real.
- La comparación de Floot enseñó 62 archivos y ningún choque. Se unió, se revisó la base real (tablas nuevas vacías, todo
  lo demás intacto) y hasta entonces se publicó.
- La carta **no** se pudo subir con un avance directo: el último commit de la rama empezaba con `[CF-Pages-Skip]`, y con eso
  Cloudflare no publica. Se unió con `git merge --no-ff` y un mensaje normal.
- `git merge -F -` no lee el mensaje de la entrada, como sí lo hace `git commit -F -`. El mensaje va en un archivo.
- No se mandó ningún pedido ni cobro de prueba al restaurante. La primera cuenta cobrada la hacen los dueños.
- Para regresar: `git revert -m 1` del commit de la unión, y en Floot el punto "Before merge" y volver a publicar. Las tablas
  nuevas se pueden quedar: la app de antes no las usa.

Lo de abajo es el plan como se escribió antes.

## Plan

Aprobado: agregar los pagos a la base de datos del restaurante en Floot, publicar ahí la app nueva y subir la carta
nueva a la página en vivo. Se hace después de las 19:00 UTC (1 pm en Pachuca), cuando Floot renueva sus 100 cambios del día.
Unos 40 alcanzan. **No** incluye: gastar dinero, subir el límite diario, crear cuentas de prueba ni tocar la carta de Supabase.

El orden importa: primero el sistema y al final la página. La carta de hoy funciona con el servidor nuevo, y la app de hoy
con la base nueva (las dos cosas están probadas), así que en ningún momento se queda algo a medias.

## Si la máquina se reinició

- El laboratorio es la rama `respaldo-pantallas-floot` (sacarla en `$S/local`), con esta carpeta adentro: moverla a
  `$S/subida`. Después `npm ci`, `./prender.sh nuevo`. La rama `respaldo-cobro` es de antes de publicar y ya no hace falta.
- Los códigos de las mesas no están en ningún repositorio: se leen con
  `select sucursal, json_agg(codigo order by numero) from mesas where activa group by 1` y van en `$S/privado/mesas-reales.json`
  como `{ "cubitos": [...7], "plutarco": [...16] }`.

## 1. Ver que nada cambió

- `list_projects` (no gasta): el principal `05390285-576f-4d7b-94e6-472d76d786f2` debe decir actualizado 2026-12-24T02:43:31.
  Si no, alguien lo movió: leer qué cambió antes de seguir.
- `get_hosting_usage`: cuánto queda del límite de hoy ($0.30). Si ya va arriba de $0.20, avisar en vez de probar.

## 2. La copia, con su propia base

- `fork_project` del principal: nombre "Cobrar en la mesa", `copyFlootDb: "full"`.
- `execute_sql` en la copia con `pagos.sql`. Regresa los tipos nuevos: deben traer `Pagos`, `CuentaBanco` y, en `Llamadas`,
  `como`, `con` y `vistaAt`, igual que `app/helpers/schema.tsx`.
- `apply_patch` con `parches/01` a `13`, en orden, y `00` (las puertas de prueba) al último.
- `read_files` de los 62 archivos y comparar huellas: `python3 herramientas/huellas.py <salida>`; todos deben decir NUEVO.
- `typecheck` y `run_tests` (deben pasar 14 archivos: los 11 de antes y 3 nuevos).
- `run_code_in_vm` con `ensayo.mjs`, cambiando COPIA por el id de la copia. Debe terminar en "Todo bien".
- Borrar `endpoints/__dev/mesas_POST` y `endpoints/__dev/puente_POST`. **Antes de unir**: la vista previa del principal usa
  la base de verdad y serían una puerta sin llave. Guardar un punto de restauración.

## 3. Unir y publicar

- `compare_branches`: solo los 62 archivos y `helpers/schema.tsx`; ningún `__dev/*_POST`.
- `start_merge` y `get_merge_status` hasta `done`. Aquí se corre `migration.js` en la base de verdad.
- `query_database` en el principal: existen `pagos` y `cuenta_banco` vacías; siguen 23 mesas, los pedidos 2 y 3, y 0 llamadas.
- `publish_app` y `get_job_status`.

## 4. Revisar el sistema en vivo

- `node vivo-mesas.mjs` (sin permiso no se entra, y las pantallas).
- Un commit en `cobrar-en-la-mesa` **sin** `[CF-Pages-Skip]` (los textos de abajo) hace una vista previa de la página:
  `node ../subida/vivo-cobro.mjs https://cobrar-en-la-mesa.las-brisas-del-g-ero.pages.dev pedir`.
- En la base: el pedido nuevo de la mesa 4 y su llamada con `como = efectivo`, `con = 500`. Borrar esos dos renglones y nada
  más: el pedido con id mayor que 3 y la nota "Prueba, no preparar", y la llamada de esa mesa de esos minutos.

## 5. La página

- `git merge --no-ff cobrar-en-la-mesa` en `main`, con un mensaje que **no** empiece con `[CF-Pages-Skip]`, y push.
- `revisar-vivo.mjs` y `vivo-cobro.mjs https://las-brisas-del-g-ero.pages.dev` (sin pedir).

## 6. Después

- `app/` pasa a ser lo publicado: copiarla a `floot/` (sin `__dev`). `respaldar.sh` para la rama `respaldo-pantallas-floot`.
- Contarle a Christian: qué quedó, cómo hacer la primera prueba y qué falta de los dueños.

## Textos para el diseño, cuando ya esté en vivo

- "Cómo va": en vivo desde el 24 de diciembre de 2026. Falta la primera prueba en el restaurante y lo de "Falta confirmar con los dueños".
- En "Cómo se probó", al final: "Antes de publicarlo se cobró de mentira en una copia del proyecto dentro de Floot, con su
  propia base de datos: es la misma que usa el sistema real, no una parecida."

## Si algo sale mal

- Antes de unir: no pasó nada, la copia está aparte.
- Después de unir o publicar: regresar al punto "Before merge" (solo regresa el código) y publicar otra vez. Las tablas nuevas
  se quedan vacías y no estorban.
- La página: `git revert -m 1` de la unión.
