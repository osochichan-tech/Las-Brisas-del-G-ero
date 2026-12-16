# Panel del dueño — Plan de implementación

> **Para quien lo ejecute:** usar superpowers:executing-plans, tarea por tarea. Los pasos usan casillas (`- [ ]`).

**Meta:** que el dueño inicie sesión en `admin.html` y cambie precios, agregue y borre platillos, y que `carta.html` muestre esos datos desde Supabase.

**Arquitectura:** Supabase guarda grupos, categorías y platillos, con RLS. Cualquiera lee; solo los usuarios en `administradores` escriben. La carta pública lee con `fetch` a la API REST de Supabase (sin librería) y usa `data/carta.json` como respaldo. El panel usa `@supabase/supabase-js` desde un CDN con versión fija, para el login.

**Tecnología:** HTML/CSS/JS puro (módulos ES), Supabase (PostgreSQL 17, Auth, PostgREST), Python 3 para generar la semilla y Node + Playwright para las pruebas.

**Diseño:** `docs/superpowers/specs/2026-12-16-panel-dueno-design.md`

## Reglas globales

- Nunca subir a GitHub la clave secreta (service_role/secret) ni la contraseña de la base de datos. La URL y la clave pública sí van en `js/supabase-config.js`.
- Sin npm ni paso de build en el sitio.
- Todo el texto visible va en español; los mensajes de error en palabras claras.
- Los precios son pesos enteros mayores a 0, uno por tamaño de la categoría.
- Los textos de la base de datos se insertan con `textContent`, nunca con `innerHTML`.
- Se respetan las reglas de animación del sitio (solo transform/opacity, hover en `(hover:hover) and (pointer:fine)`, movimiento reducido).
- Commits en español con las líneas de atribución.

## Puntos que más pueden fallar (Review Focus)

1. Precio escrito como `85.50`, `$85`, vacío o `0`: el panel lo rechaza con un mensaje y no se manda nada (prueba en Tarea 4).
2. Doble toque en "Guardar": se guarda una sola vez y el botón se desactiva mientras guarda (Tarea 4).
3. La sesión expira a media edición: aviso y regreso al login, sin perder lo escrito en pantalla (Tarea 3).
4. Sin internet al guardar: mensaje "No se pudo guardar, revisa tu internet" y el valor se queda en el campo (Tarea 4).
5. Agregar un platillo en una categoría con tamaños y llenar solo algunos precios: el panel acepta todos llenos o solo el primero (un solo tamaño); cualquier otra combinación se rechaza, y la base de datos también la rechaza (Tareas 1 y 5).

---

### Tarea 1: Base de datos, reglas y carga de la carta

**Archivos:**
- Crear: `supabase/migraciones/001_carta.sql`, `supabase/generar-semilla.py`, `supabase/semilla.sql` (generado), `js/supabase-config.js`, `pruebas/rls.mjs`

**Interfaces que produce:**
- Tablas `grupos(id, nombre, orden)`, `categorias(id, grupo_id, nombre, tamanos text[], orden)`, `platillos(id bigint, categoria_id, nombre, detalle, precios int[], orden, actualizado)`, `administradores(user_id uuid)`.
- Función `privado.es_admin() returns boolean` (esquema que la API no publica).
- Columna `categorias.nota text`. Regla de precios: 1 precio o uno por tamaño.
- `js/supabase-config.js` exporta `SUPABASE_URL: string` y `SUPABASE_CLAVE_PUBLICA: string`.

- [x] **Paso 1:** escribir `pruebas/rls.mjs` (Node, `fetch` con la clave pública). Comprueba:
  - leer `grupos` devuelve 13, `categorias` 26 y `platillos` 150;
  - un platillo tiene `nombre`, `precios` y `categoria_id`;
  - un `POST`, un `PATCH` y un `DELETE` a `platillos` sin sesión **no cambian nada**: se vuelve a contar 150 y el precio sigue igual.
- [x] **Paso 2:** correrla contra el proyecto vacío. Esperado: FALLA (las tablas no existen).
- [x] **Paso 3:** escribir la migración:
  - las tablas con llaves foráneas;
  - un check de precios: `array_length(precios,1) >= 1 and 0 < all(precios)`;
  - el trigger `validar_precios` (la cantidad de precios = cantidad de `tamanos` de la categoría, o 1 si no tiene);
  - el trigger que actualiza `actualizado`;
  - RLS en las 4 tablas, con estas políticas:
    - lectura pública de `grupos`, `categorias` y `platillos`;
    - insertar, cambiar y borrar en `platillos` solo `to authenticated` con `es_admin()`;
    - en `administradores`, cada quien lee solo su fila.
  - `es_admin()` lleva `security definer` y `set search_path = ''`.
  
  Escribir también `generar-semilla.py` (lee `data/carta.json` y conserva el orden con `orden`).
- [x] **Paso 4:** crear el proyecto `las-brisas-del-guero` y aplicar la migración y la semilla.
- [x] **Paso 5:** correr `node pruebas/rls.mjs`. Esperado: todo ✓. Revisar los avisos de seguridad de Supabase: 0 errores.
- [x] **Paso 6:** commit «Base de datos de la carta en Supabase con reglas de acceso».

### Tarea 2: Carta pública desde Supabase (con respaldo)

**Archivos:** crear `js/datos-carta.js`; modificar `js/carta.js`. Prueba: `pruebas/carta-datos.js` (Playwright).

**Interfaces:**
- Usa: `SUPABASE_URL` y `SUPABASE_CLAVE_PUBLICA`.
- Produce: `cargarCarta(): Promise<{ grupos, categorias, origen: "supabase" | "respaldo" }>`, con la misma forma que `carta.json` (las categorías llevan `platillos: [{ id, nombre, detalle?, precios }]` en orden).

- [ ] **Paso 1:** escribir la prueba con dos casos:
  - normal: la carta muestra 150 platillos y `origen` es `supabase`;
  - con las peticiones a `*.supabase.co` bloqueadas: siguen siendo 150 platillos.
- [ ] **Paso 2:** correrla. Esperado: el primer caso FALLA.
- [ ] **Paso 3:** implementar `cargarCarta()`:
  - tres `fetch` en paralelo con `Promise.all`;
  - límite de 5 s con `AbortController`, y si falla usa el respaldo;
  - `carta.js` deja de leer `carta.json` directamente.
- [ ] **Paso 4:** correr la prueba y las de antes (axe y contraste). Esperado: todo ✓.
- [ ] **Paso 5:** commit.

### Tarea 3: Login y cierre de sesión

**Archivos:** crear `admin.html`, `css/admin.css` y `js/admin.js`. Prueba: `pruebas/admin-login.js`.

**Interfaces:**
- Produce en `js/admin.js`: `cliente` (cliente de supabase-js), `iniciarSesion(correo, contrasena): Promise<{ok, mensaje?}>`, `cerrarSesion()` y `mostrarPanel()`.

**Antes de empezar:** Christian crea la cuenta del dueño y desactiva el registro de usuarios nuevos. Claude agrega su `user_id` a `administradores`.

- [ ] **Paso 1:** escribir la prueba, con estos casos:
  - `admin.html` tiene `meta robots noindex` y no aparece en el menú;
  - una contraseña equivocada muestra «Correo o contraseña incorrectos»;
  - con sesión simulada de un usuario que no es admin, se ve «Esta cuenta no tiene permiso para editar la carta»;
  - cuando la sesión expira, regresa al login con un aviso.
- [ ] **Paso 2:** correrla. Esperado: FALLA.
- [ ] **Paso 3:** implementar. Va el formulario con `<label>`; el botón se desactiva mientras se espera la respuesta; se escucha `onAuthStateChange` para detectar la sesión expirada; y el aspecto sigue los tokens del sitio.
- [ ] **Paso 4:** correr la prueba y axe. Esperado: ✓.
- [ ] **Paso 5:** commit.

### Tarea 4: Editar precios

**Archivos:** modificar `admin.html`, `js/admin.js` y `css/admin.css`. Prueba: `pruebas/admin-precios.js`.

**Interfaces:**
- Usa: `cargarCarta()` y `cliente`.
- Produce: `validarPrecios(textos: string[]): {ok: true, precios: number[]} | {ok: false, mensaje}` y `guardarPrecios(id, precios): Promise<{ok, mensaje?}>`.

- [ ] **Paso 1:** escribir la prueba. Casos de `validarPrecios`:
  - `["85"]` es válido y da `[85]`;
  - `["85.50"]`, `["$85"]`, `[""]` y `["0"]` se rechazan, cada uno con su mensaje.
  
  Con el panel (sesión de prueba):
  - cambiar un precio y guardar hace que `carta.html` muestre el nuevo;
  - el doble clic produce una sola petición;
  - sin red (`context.setOffline`) sale el mensaje y el valor se queda en el campo.
- [ ] **Paso 2:** correrla. Esperado: FALLA.
- [ ] **Paso 3:** implementar. La lista va por categorías con los mismos filtros de la carta. Cada platillo tiene su botón «Guardar», que muestra «Guardado ✓»; debajo hay un `aria-live` para los mensajes.
- [ ] **Paso 4:** correr. Esperado: ✓. Al terminar, regresar el precio de prueba a su valor original.
- [ ] **Paso 5:** commit.

### Tarea 5: Agregar, editar y borrar platillos

**Archivos:** modificar `admin.html`, `js/admin.js` y `css/admin.css`. Prueba: `pruebas/admin-platillos.js`.

**Interfaces:**
- Usa: `validarPrecios` y `cliente`.
- Produce: `agregarPlatillo(categoriaId, {nombre, detalle, precios})`, `editarPlatillo(id, {nombre, detalle})` y `borrarPlatillo(id)`, todas `Promise<{ok, mensaje?}>`.

- [ ] **Paso 1:** escribir la prueba:
  - agregar «Prueba Claude» en Entradas hace que aparezca al final de Entradas en `carta.html`;
  - en una categoría con tamaños, llenar el segundo pero no el primero lo rechaza; llenar solo el primero se acepta;
  - un nombre vacío se rechaza;
  - editar el nombre lo cambia;
  - borrar pide confirmación con el nombre: al cancelar sigue ahí, al confirmar desaparece.
  
  Al final la carta vuelve a tener 150 platillos.
- [ ] **Paso 2:** correrla. Esperado: FALLA.
- [ ] **Paso 3:** implementar:
  - un `<dialog>` para agregar y editar, con un campo de precio por tamaño;
  - otro `<dialog>` para confirmar el borrado;
  - un platillo nuevo toma `orden` = máximo de su categoría + 1.
- [ ] **Paso 4:** correr. Esperado: ✓.
- [ ] **Paso 5:** commit.

### Tarea 6: Cierre (seguridad, accesibilidad, README)

- [ ] **Paso 1:** correr todas las pruebas:
  - `rls.mjs` otra vez, ahora también con una sesión de un usuario que no es admin: no puede escribir;
  - axe en las tres páginas, en celular y escritorio;
  - recorrido con Tab por el panel.
- [ ] **Paso 2:** buscar en el repo con `git grep` la clave secreta y la contraseña. Esperado: 0 resultados.
- [ ] **Paso 3:** actualizar el README: etapa 3, cómo funciona RLS, cómo agregar otro administrador y por qué la clave pública puede estar en el código.
- [ ] **Paso 4:** commit y push. Revisar en el sitio publicado.
