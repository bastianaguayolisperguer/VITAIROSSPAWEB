# VITAIROS Agro Intelligence · Demo integrada

La demo vive como una extensión nativa de la landing comercial y no como un producto o despliegue independiente.

## Rutas

- Landing: `/agro-intelligence/`
- Demo: `/agro-intelligence/demo/`
- Diagnóstico comercial: `/agro-intelligence/#diagnostico`

Durante desarrollo, servir la raíz del repositorio por HTTP:

```powershell
python -m http.server 4174 --bind 127.0.0.1
```

Abrir:

`http://localhost:4174/agro-intelligence/demo/`

## Deep links disponibles

- `?view=operation`
- `?view=alerts`
- `?view=traceability`
- `?scenario=water-stress`
- `?scenario=pressure-drop`
- `?scenario=schedule-gap`
- `?mode=presentation`

Los parámetros pueden combinarse. El modo presentación abre directamente la demo e inicia el recorrido guiado.

## Integración futura con la landing

La landing no se modifica en esta rama. El cambio futuro recomendado es agregar un CTA secundario `Ver demo interactiva` con destino `/agro-intelligence/demo/`:

1. junto a `Ver el producto` en el hero, o
2. junto a la ventana conceptual de la sección `#producto`.

Debe conservarse `Solicitar diagnóstico` como CTA comercial principal. El CTA de demo es exploratorio y no debe competir visualmente con él.

## Analytics preparado

La demo no instala servicios ni scripts de tracking. Cuando existe `window.dataLayer`, publica los siguientes eventos:

- `agro_demo_open`
- `agro_demo_guided_start`
- `agro_demo_scenario`
- `agro_demo_view`
- `agro_demo_decision`
- `agro_demo_complete`
- `agro_demo_contact_click`
- `agro_demo_presentation`

También emite el evento local `vitairos:analytics` para permitir una integración futura sin acoplar el producto a un proveedor.

## SEO y datos

- `noindex,follow`
- title, description y OG orientados a experiencia de producto
- todas las cifras y situaciones están rotuladas como simuladas
- no se representa una operación, cliente ni integración real

## Offline

No se implementa service worker en esta versión. Si se agrega en el futuro, debe registrarse desde esta ruta con scope explícito `/agro-intelligence/demo/` y nunca interceptar la landing ni otras verticales.

## Assets e identidad

La demo reutiliza:

- `../styles.css`
- `../vitairos-logo.webp`
- variables, botones, tipografía y lenguaje visual de Agro Intelligence

Los únicos archivos específicos son `index.html`, `demo.css` y `demo.js`.
