# VITAIROS Agro Intelligence · Demo V2

La demo vive en `/agro-intelligence/demo/` como una extensión nativa de la landing comercial. La landing no se modifica en esta rama.

## Preview local

Desde la raíz del repositorio:

```powershell
python -m http.server 4174 --bind 127.0.0.1
```

Abrir `http://127.0.0.1:4174/agro-intelligence/demo/`.

## Experiencia

El Command Center cuenta una sola historia integrada:

`predio → sensores → cambio → evento → contexto → recomendación → decisión humana → riego → respuesta → trazabilidad`

- Predio neutro: `Predio Demostrativo VITAIROS`.
- Sector protagonista: `Paltos 02`.
- Cultivo principal: palto.
- Simulación determinista de 08:00 a 16:00, sin valores aleatorios.
- Duración a 1×: 72 segundos; también dispone de 2×, 4×, pausa y reinicio.
- Modo manual: se detiene ante la recomendación y espera a la persona.
- Modo feria: ejecuta el flujo completo y rotula la aprobación como `Decisión humana simulada`.
- Todas las cifras sensibles están rotuladas como datos simulados.

## Arquitectura

La implementación mantiene responsabilidades separadas dentro de `demo.js`:

- `demoData`: sectores, escenarios y eventos de la historia.
- `scenarioEngine`: selección y contexto de escenarios.
- `simulationEngine`: reloj virtual, estado, velocidad, pausa, decisión y progreso.
- `UI`: representación visual, navegación, accesibilidad y sincronización de URL.

Esta separación permite reemplazar más adelante `simulationEngine` por un `realSensorAdapter` sin rehacer la experiencia de interfaz.

## Deep links

- `?view=events`
- `?view=history`
- `?scenario=water-stress`
- `?scenario=irrigation-long`
- `?scenario=rain-next`
- `?scenario=record-gap`
- `?mode=presentation`
- `?attract=1` (vista de atracción para QA)

Los parámetros pueden combinarse. Se preserva compatibilidad con los valores anteriores `pressure-drop` y `schedule-gap`.

## Escenarios

- Necesidad de riego (principal).
- Riego prolongado.
- Lluvia próxima.
- Registro incompleto.

## Integración futura con la landing

La landing no se modifica. El cambio futuro recomendado sigue siendo un CTA secundario `Ver demo interactiva` hacia `/agro-intelligence/demo/`, sin competir con `Evaluar mi operación` o el diagnóstico comercial.

## Analytics preparado

La demo no instala proveedores externos. Si existe `window.dataLayer`, emite eventos `agro_demo_*`; además, publica `vitairos:analytics` para una integración futura desacoplada.

## SEO, red y offline

- `noindex,follow`.
- Sin backend, APIs externas, IA real ni servicios de terceros.
- Sin service worker; la demo no intercepta la landing ni otras rutas.
- Sin nombres de clientes o predios reales.

## QA y capturas

Ejecutar:

```powershell
node tests/agro-demo-qa.mjs
```

Valida 1920×1080, 1440, 1024×768, 768, 390 y 320; también cubre deep links, touch, reduced motion, simulación reproducible, reinicio, modo presentación y errores de red/runtime.

Las capturas se generan en `artifacts/agro-intelligence-demo-v2/` junto con `contact-sheet.png`.
