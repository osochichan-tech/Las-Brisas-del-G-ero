# Las Brisas del Güero 🦐

Sitio web de **Las Brisas del Güero**, marisquería con dos sucursales (Cubitos y Plutarco). Muestra la carta completa, los platillos más pedidos, el buffet de fin de semana, las sucursales y reseñas de clientes.

Proyecto de portafolio hecho con HTML, CSS y JavaScript, sin frameworks.

**Ver en línea:** <https://osochichan-tech.github.io/Las-Brisas-del-G-ero/>

> Avance por pasos:
>
> - [x] Paso 1: estructura, tokens de diseño y estilos base
> - [x] Paso 2: página de inicio
> - [x] Paso 3: carta con filtros (datos en `data/carta.json`)
> - [x] Paso 4: movimiento e interacciones
> - [x] Paso 5: revisión de accesibilidad y celular
> - [x] Publicación en GitHub Pages

## Capturas

| Inicio | Carta |
|---|---|
| ![Página de inicio en computadora](docs/capturas/inicio-escritorio.webp) | ![Carta en computadora con filtros](docs/capturas/carta-escritorio.webp) |

<p>
  <img src="docs/capturas/inicio-celular.webp" alt="Inicio en celular" width="260">
  &nbsp;
  <img src="docs/capturas/carta-celular.webp" alt="Carta en celular con el filtro Cócteles y aguachiles" width="260">
</p>

## Accesibilidad

Revisado en celular (390 px y 320 px) y en computadora (1440 px):

- **0 errores** con [axe-core](https://github.com/dequelabs/axe-core) (WCAG 2.2 AA) en las dos páginas.
- **Contraste medido sobre la foto y los degradados**, que axe no puede revisar: todo el texto pasa 4.5:1 (o 3:1 en títulos grandes).
- **Navegable solo con teclado**: enlace "Saltar al contenido", anillo de foco dorado de 3 px y orden lógico.
- Botones y enlaces de al menos **44 px** de alto para tocar con el dedo.
- Filtros con `aria-pressed` y resumen con `aria-live`: el lector de pantalla anuncia el cambio.
- Respeta **"reducir movimiento"**: sin desplazamientos ni escalas, solo fundidos.
- Sin desbordes horizontales a 320 px (equivale a 400 % de zoom).

## Tecnologías

- **HTML5** semántico (`header`, `nav`, `main`, `section`, `footer`).
- **CSS** con variables (tokens de diseño), `clamp()` para tipografía fluida y diseño *mobile-first*.
- **JavaScript** puro para los filtros de la carta y las animaciones.
- **Git y GitHub Pages** para control de versiones y hospedaje gratuito.

## Estructura

```
├── index.html          Página de inicio
├── carta.html          Carta completa
├── admin.html          Panel del dueño (no aparece en el menú)
├── css/
│   ├── tokens.css      Colores, fuentes, tamaños y tiempos (se cambian en un solo lugar)
│   ├── base.css        Reinicio y estilos generales
│   ├── components.css  Encabezado, botones y tarjetas
│   ├── pages.css       Secciones propias de cada página
│   └── admin.css       Login y panel del dueño
├── js/
│   ├── main.js             Barra que se esconde al bajar en celular
│   ├── carta.js            Dibuja la carta y maneja los filtros
│   ├── datos-carta.js      Trae la carta de Supabase (o del respaldo)
│   ├── supabase-config.js  URL y clave PÚBLICA de Supabase
│   ├── supabase-cliente.js Conexión con sesión (login y "Recordarme")
│   ├── admin.js            Panel: iniciar y cerrar sesión
│   ├── panel-precios.js    Panel: lista de platillos y guardar precios
│   ├── panel-platillos.js  Panel: agregar, editar y borrar (ventanas <dialog>)
│   ├── panel-red.js        Panel: manda cambios y traduce los errores
│   └── precios.js          Revisa los precios escritos (sin centavos, sin $...)
├── data/carta.json     Respaldo de la carta, por si Supabase no responde
├── supabase/
│   ├── migraciones/    SQL de las tablas y reglas de acceso (RLS)
│   └── generar-semilla.py  Carga inicial de los 150 platillos desde el JSON
├── pruebas/            Pruebas de las reglas de acceso y de la carta
└── assets/
    ├── fonts/          Fuentes descargadas (no dependen de Google)
    └── img/            Logo y fotos
```

## Cómo correrlo

1. Clona el repositorio:
   ```bash
   git clone https://github.com/osochichan-tech/Las-Brisas-del-G-ero.git
   cd Las-Brisas-del-G-ero
   ```
2. Levanta un servidor local (la carta se carga con `fetch`, que no funciona abriendo el archivo con doble clic):
   ```bash
   python3 -m http.server 8000
   ```
   También sirve la extensión **Live Server** de VS Code.
3. Abre <http://localhost:8000> en el navegador.

## Cómo cambiar un precio

La carta vive en una base de datos de **Supabase** (tabla `platillos`).
Pronto los dueños la editarán desde un panel con su propia cuenta; mientras
tanto se cambia en Supabase → Table Editor → `platillos`.

Cada platillo guarda sus precios como una lista: `{165}` si tiene uno solo,
o `{105,135,175}` si tiene un precio por tamaño (cócteles, aguas), en el mismo
orden que los `tamanos` de su categoría.

`data/carta.json` es solo un **respaldo**: la página lo usa si Supabase no
responde en 5 segundos. Si cambias precios en Supabase, el respaldo se queda
con los viejos hasta que se actualice.

## Créditos

- **Fuentes** (licencia [SIL Open Font License 1.1](https://openfontlicense.org)):
  [Fraunces](https://fonts.google.com/specimen/Fraunces) para títulos,
  [Inter](https://fonts.google.com/specimen/Inter) para texto y
  [Caveat Brush](https://fonts.google.com/specimen/Caveat+Brush) para la palabra de acento.
- **Fotos** de las sucursales Cubitos y Plutarco: © Las Brisas del Güero, usadas con permiso del negocio.
- Logo y contenido de la carta: © Las Brisas del Güero.
