# Panel del dueño: editar la carta — Diseño

Fecha: 2026-12-16 · Etapa 3, primer paso

## Para qué

El dueño de Las Brisas del Güero quiere mantener la carta de la página al día
él mismo, desde su celular, sin pedirle a Christian cada cambio. Si un precio
sube o un platillo se acaba, la página pública debe reflejarlo en segundos.

## Metas

- Iniciar sesión con correo y contraseña. Puede haber varios administradores:
  Christian (para probar y dar soporte) y los dueños. No hay registro público.
- Cambiar el precio (o los precios por tamaño) de cualquier platillo.
- **Agregar** un platillo a una categoría existente.
- **Eliminar** un platillo, con confirmación antes de borrar.
- Corregir nombre y detalle de un platillo *(decisión de Claude: hace falta
  para arreglar errores de escritura al agregar)*.
- La carta pública (`carta.html`) lee los datos de la base de datos.

## Fuera de alcance (por ahora)

- Cuentas para clientes, pedidos o carrito.
- Crear, renombrar o borrar categorías y grupos.
- Cambiar el orden de los platillos (los nuevos van al final de su categoría).
- Fotos de platillos, historial de cambios y deshacer.
- Editar el buffet, los horarios u otros textos del inicio.
- Marcar platillos como agotados. *(Decisión de Christian: cambia durante el
  día y los dueños se lo avisan a cada cliente por WhatsApp.)*

## Lo que haría que fallara aunque "funcione"

- Que alguien sin sesión pueda modificar la carta (por ejemplo, saltándose el
  JavaScript y llamando a la base de datos directo).
- Que una clave secreta termine en GitHub.
- Que el dueño no sepa si sus cambios se guardaron.
- Que la carta pública se quede en blanco si la base de datos falla.

## Enfoques considerados

1. **Supabase (elegido).** Base de datos PostgreSQL, login y reglas de acceso
   en un solo servicio con plan gratuito. Funciona con el sitio estático en
   GitHub Pages y con JS puro. Es un buen tema para el portafolio.
2. **GitHub API desde el panel.** El panel editaría `carta.json` haciendo
   commits. Requiere un token de GitHub por dueño y cada cambio tarda en
   publicarse; es incómodo para alguien no técnico. Se descarta.
3. **Firebase.** Equivalente a Supabase, pero con base de datos de documentos
   (no SQL). Se descarta porque SQL enseña más y la carta es una tabla natural.

## Datos (PostgreSQL en Supabase)

Copia la forma actual de `data/carta.json`:

| Tabla | Columnas |
|---|---|
| `grupos` | `id` text PK, `nombre`, `orden` int |
| `categorias` | `id` text PK, `grupo_id` → grupos, `nombre`, `tamanos` text[] o null, `nota` text o null, `orden` int |
| `platillos` | `id` bigint identity PK, `categoria_id` → categorias, `nombre`, `detalle` o null, `precios` integer[], `orden` int, `actualizado` timestamptz |
| `administradores` | `user_id` uuid PK → auth.users |

- `precios` tiene un número por tamaño de la categoría, o uno solo (si la
  categoría no tiene tamaños, o si el platillo se vende en un solo tamaño,
  como la "Botella de agua natural" en Aguas). La base de datos revisa esto y
  que los precios sean mayores a 0.
- La función `es_admin()` vive en un esquema `privado` que la API de Supabase
  no publica (sugerencia del revisor de seguridad de Supabase).
- El SQL vive en el repo (`supabase/migraciones/`), así el portafolio muestra
  cómo se armó la base de datos. Los 150 platillos se cargan con un script
  generado desde `carta.json`.

## Seguridad

- **Row Level Security (RLS)** activado en todas las tablas.
  - Cualquiera puede **leer** `grupos`, `categorias` y `platillos`.
  - Solo un usuario que esté en `administradores` puede **insertar, cambiar o
    borrar** platillos. La regla la revisa el servidor, no el JavaScript.
- Registro de usuarios **desactivado** en Supabase. Cada cuenta de
  administrador (Christian y los dueños) se crea a mano en el panel de
  Supabase. La contraseña nunca pasa por el chat ni por el código.
- La **clave pública** (publishable/anon) y la URL del proyecto van en
  `js/supabase-config.js` y **sí se suben a GitHub**: están hechas para estar
  en el navegador, y lo que protege los datos es RLS.
- La **clave secreta** (service_role/secret) y la contraseña de la base de
  datos **nunca** se suben ni se usan en el sitio. `.env` ya está en
  `.gitignore`.
- `admin.html` lleva `<meta name="robots" content="noindex">` y no aparece en
  el menú. Esto evita que Google la muestre, pero no es la protección: la
  protección es el login + RLS.

## Lo que ve el dueño (`admin.html`)

```
┌──────────────────────────────┐
│ [logo]  Panel de la carta    │
│                              │
│  Correo   [______________]   │
│  Contraseña [____________]   │
│        [ Entrar ]            │
└──────────────────────────────┘
          ↓ al entrar
┌──────────────────────────────┐
│ Panel · Cerrar sesión        │
│ [Entradas][Cócteles][...]  → │  ← mismos filtros que la carta
│                              │
│ ENTRADAS          [+ Agregar]│
│ Empanada de camarón          │
│ Por pieza                    │
│ $ [ 48 ]                     │
│ [Guardar]  [Editar] [Borrar] │
│ ──────────────────────────── │
│ ...                          │
└──────────────────────────────┘
```

- Pensado primero para celular: campos y botones de al menos 44 px.
- Cada platillo se guarda por separado y muestra "Guardado ✓" o el error en
  palabras claras ("No se pudo guardar, revisa tu internet").
- **Agregar**: formulario con nombre, detalle (opcional) y un precio por cada
  tamaño de la categoría.
- **Borrar**: pide confirmar con el nombre del platillo a la vista.
- Si la sesión expira, regresa a la pantalla de login con un aviso.
- Mismos colores, fuentes y reglas de animación del sitio.

## Carta pública

- `carta.js` pide los datos a Supabase y arma el mismo objeto que hoy viene del
  JSON, así el resto del código no cambia.
- Si Supabase no responde, usa `data/carta.json` como respaldo. *(Nota: el
  respaldo puede tener precios viejos; aceptable para una falla temporal.)*
- La carta pública se ve igual que hoy; solo cambia de dónde salen los datos.

## Cómo se construye (decisiones de Claude)

- Proyecto nuevo de Supabase llamado "las-brisas-del-guero", plan gratuito.
  Claude lo crea y configura con el conector de Supabase, con el visto bueno
  de Christian.
- Librería oficial `@supabase/supabase-js` cargada como módulo ES desde un CDN
  con versión fija. No se necesita npm ni build: el sitio sigue siendo
  HTML/CSS/JS.
- Archivos nuevos: `admin.html`, `css/admin.css`, `js/admin.js`,
  `js/supabase-config.js`, `js/datos-carta.js` (lectura compartida entre
  carta y panel), `supabase/migraciones/*.sql`.
- Pasos pequeños, cada uno con commit y resultado mostrado:
  1. Base de datos, reglas y carga de los 150 platillos.
  2. Carta pública leyendo de Supabase (con respaldo).
  3. Login y cierre de sesión.
  4. Editar precios.
  5. Agregar, editar y borrar platillos.
  6. Pruebas de seguridad (intentar escribir sin sesión), accesibilidad y README.

## Lo que necesita hacer Christian

- Aprobar la creación del proyecto en Supabase.
- Crear la cuenta del dueño en Supabase → Authentication → Add user (con el
  correo del dueño y una contraseña que él elija). Claude da los pasos y
  después agrega ese usuario a `administradores` con SQL (solo se necesita su
  id, nunca la contraseña).
