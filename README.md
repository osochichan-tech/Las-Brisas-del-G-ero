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
├── css/
│   ├── tokens.css      Colores, fuentes, tamaños y tiempos (se cambian en un solo lugar)
│   ├── base.css        Reinicio y estilos generales
│   ├── components.css  Encabezado, botones y tarjetas
│   └── pages.css       Secciones propias de cada página
├── js/
│   ├── main.js         Barra que se esconde al bajar en celular
│   └── carta.js        Dibuja la carta desde el JSON y maneja los filtros
├── data/carta.json     Los 150 platillos y sus precios (se editan solo aquí)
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

Todo está en `data/carta.json`. Cada platillo se ve así:

```json
{ "nombre": "A las brisas", "precios": [165] }
```

Cambia el número, guarda y recarga la página. Los platillos con varios tamaños
(cócteles, aguas) tienen un precio por tamaño, en el mismo orden que `"tamanos"`.

## Créditos

- **Fuentes** (licencia [SIL Open Font License 1.1](https://openfontlicense.org)):
  [Fraunces](https://fonts.google.com/specimen/Fraunces) para títulos,
  [Inter](https://fonts.google.com/specimen/Inter) para texto y
  [Caveat Brush](https://fonts.google.com/specimen/Caveat+Brush) para la palabra de acento.
- **Foto de portada** (ostiones): temporal, tomada de una reseña de cliente en Google. Se reemplazará por fotos propias del restaurante.
- Logo y contenido de la carta: © Las Brisas del Güero.
