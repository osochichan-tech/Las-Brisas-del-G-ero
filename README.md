# Las Brisas del Güero 🦐

Sitio web de **Las Brisas del Güero**, marisquería con dos sucursales (Cubitos y Plutarco). Muestra la carta completa, los platillos más pedidos, el buffet de fin de semana, las sucursales y reseñas de clientes.

Proyecto de portafolio hecho con HTML, CSS y JavaScript, sin frameworks.

> 🚧 En construcción. Avance por pasos:
>
> - [x] Paso 1: estructura, tokens de diseño y estilos base
> - [x] Paso 2: página de inicio
> - [x] Paso 3: carta con filtros (datos en `data/carta.json`)
> - [ ] Paso 4: movimiento e interacciones
> - [ ] Paso 5: revisión de accesibilidad y celular
> - [ ] Publicación en GitHub Pages

## Capturas

_Se agregarán al terminar el paso 5._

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
├── data/carta.json     Los 151 platillos y sus precios (se editan solo aquí)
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
