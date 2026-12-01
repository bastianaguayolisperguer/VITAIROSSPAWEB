# VITAIROS Industrial AI · Mining Command Center

La demo vive en `/vitairos-industrial-ai/demo/` como una extensión nativa de la landing industrial. Utiliza exclusivamente datos simulados y la operación ficticia `Operación Demostrativa VITAIROS`.

## Preview local

Desde la raíz del repositorio:

```powershell
python -m http.server 4175 --bind 127.0.0.1
```

Abrir `http://127.0.0.1:4175/vitairos-industrial-ai/demo/`.

## Historia

`operación → activos → telemetría → cambio → evento → interpretación → contexto → recomendación → decisión humana → acción → respuesta → trazabilidad`

- Caso principal: correa transportadora `CV-02`.
- Secuencia determinista de 78 segundos a 1×; también incluye 2×, 4×, pausa y reinicio.
- El modo manual se detiene ante la recomendación y espera una decisión humana.
- El modo feria completa el flujo y rotula la aprobación como `Decisión humana simulada`.
- No se afirma una falla real, mantenimiento predictivo definitivo ni una recomendación técnica oficial.

## Arquitectura

`demo.js` mantiene responsabilidades separadas:

- `demoData`: activos, escenarios y eventos.
- `scenarioEngine`: selección y contexto del escenario.
- `simulationEngine`: reloj virtual, progreso, velocidad, pausa y decisión.
- `UI`: representación, navegación, accesibilidad y deep links.

La separación prepara el reemplazo futuro de `simulationEngine` por `realTelemetryAdapter` sin rehacer la experiencia de interfaz. La demo no implementa backend, IA real, APIs externas, MQTT, autenticación ni tracking de terceros.

## Deep links

- `?view=events`
- `?view=history`
- `?scenario=pb03-pressure`
- `?scenario=ml01-energy`
- `?scenario=inspection-gap`
- `?mode=presentation`
- `?attract=1`

Los parámetros pueden combinarse.

## Analytics preparado

Si existe `window.dataLayer`, se publican eventos `industrial_demo_*`. También se emite el evento desacoplado `vitairos:analytics`.

## QA y capturas

```powershell
node tests/industrial-demo-qa.mjs
```

Valida 1920×1080, 1440, 1024×768, 768, 390 y 320; touch, reduced motion, deep links, reinicio, reproducibilidad, presentación, modo de atracción, CTA de landing, errores de runtime/red y overflow horizontal.

Las capturas se generan en `artifacts/mining-intelligence-demo/`.
